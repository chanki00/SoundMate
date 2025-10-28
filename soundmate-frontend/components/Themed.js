import { Text as DefaultText, View as DefaultView } from 'react-native';

// 심플 버전: 바로 RN 컴포넌트 래핑 (다크/라이트 테마 로직 제거)
export function Text(props) {
  return <DefaultText {...props} />;
}
export function View(props) {
  return <DefaultView {...props} />;
}
