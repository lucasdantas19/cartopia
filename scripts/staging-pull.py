#!/usr/bin/env python3
"""Poll GitHub over outbound HTTPS for the exact successful develop artifact."""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

BASE = Path("/srv/cartopia-staging")
REPO = "lucasdantas19/cartopia"
API = "https://api.github.com/repos/" + REPO
MAX_DOWNLOAD = 300 * 1024 * 1024
SHA = re.compile(r"[a-f0-9]{40}\Z")
DIGEST = re.compile(r"sha256:([a-f0-9]{64})\Z")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = urllib.request.build_opener(NoRedirect())


def request(url, token=None):
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != "https" or parsed.hostname != "api.github.com":
        raise ValueError("Unexpected GitHub API endpoint")
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "Cartopia-staging-pull",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = "Bearer " + token
    return urllib.request.Request(url, headers=headers)


def api_json(path, token=None):
    with OPENER.open(request(API + path, token), timeout=20) as response:
        return json.load(response)


def copy_bounded(source, target, max_bytes):
    size = 0
    digest = hashlib.sha256()
    with target.open("xb") as dest:
        while chunk := source.read(1024 * 1024):
            size += len(chunk)
            if size > max_bytes:
                raise ValueError("Download exceeds limit")
            digest.update(chunk)
            dest.write(chunk)
    return digest.hexdigest()


def download_artifact(artifact_id, token, path):
    url = API + f"/actions/artifacts/{artifact_id}/zip"
    try:
        with OPENER.open(request(url, token), timeout=30) as response:
            return copy_bounded(response, path, MAX_DOWNLOAD)
    except urllib.error.HTTPError as err:
        if err.code not in (301, 302, 303, 307, 308):
            raise
        location = err.headers.get("Location", "")
    parsed = urllib.parse.urlsplit(location)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username:
        raise ValueError("Artifact redirect is not valid HTTPS")
    # Important: never forward GitHub authorization to the signed storage URL.
    with urllib.request.urlopen(urllib.request.Request(
            location, headers={"User-Agent": "Cartopia-staging-pull"}), timeout=60) as response:
        return copy_bounded(response, path, MAX_DOWNLOAD)


def select_run(runs, sha):
    for run in runs:
        if (run.get("head_sha") == sha and run.get("head_branch") == "develop"
                and run.get("head_repository", {}).get("full_name") == REPO
                and run.get("status") == "completed"
                and run.get("conclusion") == "success"):
            return run
    return None


def select_artifact(artifacts, sha, run_id):
    for item in artifacts:
        workflow = item.get("workflow_run") or {}
        if (item.get("name") == "cartopia-staging-" + sha and not item.get("expired")
                and workflow.get("id") == run_id and workflow.get("head_sha") == sha
                and workflow.get("head_branch") == "develop"
                and DIGEST.fullmatch(item.get("digest") or "")
                and 0 < item.get("size_in_bytes", 0) <= MAX_DOWNLOAD):
            return item
    return None


def unpack_checked(path, bundle, expected_digest, actual_digest):
    if not DIGEST.fullmatch(expected_digest) or expected_digest[7:] != actual_digest:
        raise ValueError("GitHub artifact SHA-256 mismatch")
    with zipfile.ZipFile(path) as archive:
        files = archive.infolist()
        if len(files) != 1 or files[0].filename != "cartopia-staging.tgz":
            raise ValueError("Unexpected ZIP contents")
        if not 0 < files[0].file_size <= MAX_DOWNLOAD:
            raise ValueError("Unexpected bundle size")
        with archive.open(files[0]) as source:
            copy_bounded(source, bundle, MAX_DOWNLOAD)


def main():
    if os.getuid() != BASE.stat().st_uid:
        raise RuntimeError("Must run as cartopia_stage")
    token = (BASE / "shared/github-actions-read-token").read_text().strip()
    if not token or "\n" in token:
        raise RuntimeError("Missing or invalid Actions read token")
    # The repository is public. The branch lookup requires no token (Actions
    # read on the fine-grained token is sufficient for the rest).
    sha = api_json("/git/ref/heads/develop")["object"]["sha"]
    if not SHA.fullmatch(sha):
        raise RuntimeError("Invalid branch SHA")
    current = BASE / "current"
    if current.is_symlink() and current.resolve().name == sha:
        return
    failed = BASE / "shared/failed-pull-sha"
    if failed.exists() and failed.read_text().strip() == sha:
        print("Latest staging deployment failed previously; review logs before retry.", flush=True)
        return
    runs = api_json("/actions/workflows/staging.yml/runs?branch=develop&status=success&per_page=10", token)["workflow_runs"]
    run = select_run(runs, sha)
    if not run:
        print("Waiting for successful CI on current develop commit", sha[:12], flush=True)
        return
    artifacts = api_json(f"/actions/runs/{run['id']}/artifacts", token)["artifacts"]
    artifact = select_artifact(artifacts, sha, run["id"])
    if not artifact:
        raise RuntimeError("No verified staging artifact for this successful run")
    with tempfile.TemporaryDirectory(prefix=".staging-pull-", dir=BASE / "shared") as dirname:
        directory = Path(dirname)
        zip_path = directory / "artifact.zip"
        bundle = directory / "cartopia-staging.tgz"
        digest = download_artifact(artifact["id"], token, zip_path)
        unpack_checked(zip_path, bundle, artifact["digest"], digest)
        # Recheck branch HEAD after download; do not deploy a stale artifact.
        if api_json("/git/ref/heads/develop")["object"]["sha"] != sha:
            print("New develop commit arrived; skipping outdated artifact.", flush=True)
            return
        env = {**os.environ, "SSH_ORIGINAL_COMMAND": "deploy-cartopia " + sha}
        with bundle.open("rb") as payload:
            result = subprocess.run(["/usr/local/bin/cartopia-staging-receive"], env=env, stdin=payload)
        if result.returncode:
            failed.write_text(sha + "\n")
            raise RuntimeError("Staging receiver failed; current release was not changed")
        if not current.is_symlink() or current.resolve().name != sha:
            raise RuntimeError("Receiver did not activate expected release")
        failed.unlink(missing_ok=True)
        print("Staging active:", sha, flush=True)


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as exc:
        # Avoid logging response bodies, authorization, or signed URLs.
        print(f"GitHub HTTPS request failed: {exc.code}", file=sys.stderr)
        sys.exit(1)
    except (OSError, RuntimeError, ValueError, KeyError, zipfile.BadZipFile) as exc:
        print(f"Staging pull failed: {type(exc).__name__}", file=sys.stderr)
        sys.exit(1)
