// components/Themed.js
import * as React from 'react';
import { Text as RNText, View as RNView } from 'react-native';

// 유니코드 기반 간단 판별
const hasHangul = (s) => /[\u3131-\uD79D]/.test(s);     // 한글 자모+음절
const hasLatin  = (s) => /[A-Za-z]/.test(s);

function pickFontFamily(raw) {
  const text = typeof raw === 'string' ? raw : '';
  if (hasHangul(text)) return 'Pretendard';
  if (hasLatin(text)) return 'IBM Plex Sans';
  // 숫자/기호만 있으면 한글 맥락에 맞춰 Pretendard 채택
  return 'Pretendard';
}

/**
 * props:
 *  - langHint: 'ko' | 'en' | undefined  → 강제 힌트로 폰트 고정
 *  - style: RN 스타일
 */
export function Text({ style, children, langHint, ...rest }) {
  const flat =
    Array.isArray(children) ? children.join('') :
    typeof children === 'number' ? String(children) :
    typeof children === 'string' ? children : '';

  const fontFamily =
    langHint === 'ko' ? 'Pretendard' :
    langHint === 'en' ? 'IBM Plex Sans' :
    pickFontFamily(flat);

  return (
    <RNText
      {...rest}
      style={[
        { fontFamily, color: '#242424' },
        style,
      ]}
    >
      {children}
    </RNText>
  );
}

export function View(props) {
  return <RNView {...props} />;
}
