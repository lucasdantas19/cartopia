import Svg, { Circle, G, Path, Rect } from 'react-native-svg'
import { colors, themes } from '../theme'

type Props = {
  kind?: 'letter' | 'mailbox' | 'delivery' | 'map'
  size?: number
}

/** Decorative illustrations built from the Cartopia envelope and star. */
export function LetterIllustration({ kind = 'letter', size = 96 }: Props) {
  const primary = colors.primary
  const violet = themes.vibrant.brand.violet
  const gold = colors.brandYellow

  return (
    <Svg
      accessibilityElementsHidden
      height={size}
      width={size}
      viewBox="0 0 120 120"
      fill="none"
    >
      <Circle cx={60} cy={60} r={46} fill={colors.sand} />
      <Path d="M12 69C23 42 90 24 108 46" stroke={violet} strokeWidth={1.5} strokeDasharray="3 5" />
      <Path d="M98 15l2.5 6.5L107 24l-6.5 2.5L98 33l-2.5-6.5L89 24l6.5-2.5z" fill={gold} />
      <Circle cx={17} cy={83} r={3} fill={violet} />
      {kind === 'map' ? (
        <G stroke={primary} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
          <Path d="M24 48l24-9 24 9 24-9v40l-24 9-24-9-24 9z" fill={colors.cyanTint} />
          <Path d="M48 39v40m24-31v40" />
          <Path d="M44 62c14-13 21 13 35-1" stroke={violet} strokeDasharray="3 5" />
        </G>
      ) : kind === 'mailbox' ? (
        <G stroke={primary} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
          <Path d="M31 76V51a19 19 0 0 1 38 0v25z" fill={colors.brandVioletTint} />
          <Path d="M50 32h23a19 19 0 0 1 19 19v25H69V51a19 19 0 0 0-19-19z" fill={colors.surface} />
          <Path d="M40 53h18m-9 23v15m32-40V34h12" />
        </G>
      ) : (
        <G rotation={kind === 'delivery' ? -12 : -8} origin="60, 60">
          <Rect x={27} y={43} width={71} height={47} rx={8} fill={colors.brandVioletTint} />
          <Rect x={23} y={37} width={71} height={47} rx={8} fill={colors.surface} stroke={primary} strokeWidth={3} />
          <Path d="M26 41l32 23 33-23M26 80l23-19m42 19L68 61" stroke={primary} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={58} cy={62} r={9} fill={primary} />
          <Path d="M58 56l1.7 4.3 4.3 1.7-4.3 1.7L58 68l-1.7-4.3L52 62l4.3-1.7z" fill={gold} />
        </G>
      )}
    </Svg>
  )
}
