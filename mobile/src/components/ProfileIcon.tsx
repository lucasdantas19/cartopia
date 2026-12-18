import Svg, { Circle, Path } from 'react-native-svg'
import { colors } from '../theme'

export type ProfileIconName = 'person' | 'people' | 'pin' | 'bookmark' | 'bell' | 'shield' | 'edit' | 'logout' | 'chevron'

function IconShape({ name }: { name: ProfileIconName }) {
  switch (name) {
    case 'person':
      return (
        <>
          <Circle cx={12} cy={8} r={3.5} />
          <Path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" />
        </>
      )
    case 'people':
      return (
        <>
          <Circle cx={9} cy={8} r={3} />
          <Path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1" />
        </>
      )
    case 'pin':
      return (
        <>
          <Path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z" />
          <Circle cx={12} cy={10} r={2.5} />
        </>
      )
    case 'bookmark':
      return <Path d="M6 3h12v18l-6-4-6 4z" />
    case 'bell':
      return <Path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4" />
    case 'shield':
      return (
        <>
          <Path d="M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z" />
          <Path d="m9 12 2 2 4-5" />
        </>
      )
    case 'edit':
      return <Path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4" />
    case 'logout':
      return <Path d="M10 4H5v16h5m4-12 4 4-4 4m-5-4h9" />
    case 'chevron':
      return <Path d="m9 6 6 6-6 6" />
  }
}

export function ProfileIcon({ name, color = colors.primary, size = 22 }: {
  name: ProfileIconName
  color?: string
  size?: number
}) {
  return (
    <Svg
      accessibilityElementsHidden
      fill="none"
      height={size}
      width={size}
      viewBox="0 0 24 24"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <IconShape name={name} />
    </Svg>
  )
}
