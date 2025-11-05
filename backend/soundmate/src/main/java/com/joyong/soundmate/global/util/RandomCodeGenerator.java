package com.joyong.soundmate.global.util;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

@Component
public class RandomCodeGenerator {

    private static final char[] DIGITS = "0123456789".toCharArray();
    private final SecureRandom random = new SecureRandom();

    public String generateNumericCode(int length) {
        if (length <= 0) {
            throw new IllegalArgumentException("length must be positive");
        }
        // 숫자 전용 난수 코드 생성 (등록 코드 재발급용)
        char[] buf = new char[length];
        for (int i = 0; i < length; i++) {
            buf[i] = DIGITS[random.nextInt(DIGITS.length)];
        }
        return new String(buf);
    }
}
