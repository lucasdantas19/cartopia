import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { colors } from '../theme'

type Kind = 'mailbox' | 'delivery' | 'new-letter'

type Props = {
  kind: Kind
}

export function HomeShortcutIcon({ kind }: Props) {
  return (
    <Svg
      accessibilityElementsHidden
      fill="none"
      height={32}
      stroke={colors.surface}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.6}
      viewBox="0 0 24 24"
      width={32}
    >
      {kind === 'mailbox' ? (
        <>
          <Path d="M3 11a5.5 5.5 0 0 1 11 0v7H3zM8.5 5.5H16a5 5 0 0 1 5 5V18h-7M6 11h5M10 18v4m3-4v4M17 11V2h5v4h-5" />
        </>
      ) : kind === 'delivery' ? (
        <>
          <Circle cx={5} cy={17} r={4} />
          <Circle cx={19} cy={17} r={4} />
          <Path d="m5 17 5-9 5 9H5l6-6h6m2 6-3-12h3M8 8h4" />
          <Rect height={5.5} rx={1} width={8} x={2} y={2} />
          <Path d="m2.5 2.5 3.5 2.7 3.5-2.7" />
        </>
      ) : (
        <>
          <Rect height={14} rx={2} width={18} x={3} y={5} />
          <Path d="m4 7 8 6 8-6M4 18l6-6m10 6-6-6" />
          <Circle cx={19} cy={18} fill={colors.surface} r={4.5} stroke={colors.surface} strokeWidth={1.3} />
          <Path d="M19 15.8v4.4m-2.2-2.2h4.4" stroke={colors.primary} strokeWidth={1.3} />
        </>
      )}
    </Svg>
  )
}
