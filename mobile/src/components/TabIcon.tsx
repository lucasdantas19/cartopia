import { type ColorValue } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { iconStyle } from '../theme'

type Props = {
  name: 'home' | 'letter' | 'account' | 'map' | 'delivery' | 'notification' | 'plus'
  color: ColorValue
}

export function TabIcon({ name, color }: Props) {
  return (
    <Svg
      accessibilityElementsHidden
      fill="none"
      height={24}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={iconStyle.strokeWidth}
      viewBox="0 0 24 24"
      width={24}
    >
      {name === 'home' ? (
        <Path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
      ) : name === 'letter' ? (
        <>
          <Path d="M3 19V9a6 6 0 0 1 12 0v10H3zM15 7h6v12h-6M7 11h4M9 19v3M18 7V2h4v3h-4" />
        </>
      ) : name === 'account' ? (
        <>
          <Circle cx={12} cy={8} r={3.5} />
          <Path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" />
        </>
      ) : name === 'map' ? (
        <Path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15" />
      ) : name === 'delivery' ? (
        <Path d="m3 10 19-7-7 19-4-8-8-4zM11 14 22 3" />
      ) : name === 'notification' ? (
        <Path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4" />
      ) : (
        <Path d="M12 5v14m-7-7h14" />
      )}
    </Svg>
  )
}
