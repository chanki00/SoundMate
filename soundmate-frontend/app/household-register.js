// app/household-register.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BaseButton from '../components/BaseButton';
import { Text } from '../components/Themed';
import { issueRegistrationCode, registerDevice } from '../src/api/userToken';
import useUnitStore from '../src/store/unitStore';
import { mapRoomNumberToRoomId } from '../src/utils/room';

const NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export default function HouseholdRegisterScreen() {
  const insets = useSafeAreaInsets();
  const setUnitInfo = useUnitStore(state => state.setUnitInfo);
  const [step, setStep] = useState(1); // 1: 호수 입력, 2: 코드 입력
  const [householdNumber, setHouseholdNumber] = useState('');
  const [code, setCode] = useState('');
  const [showKeypad, setShowKeypad] = useState(true); // 기본적으로 키패드 표시
  const [isLoading, setIsLoading] = useState(false); // 등록 중 로딩 상태
  const [isIssuingCode, setIsIssuingCode] = useState(false); // 등록 코드 발급 중
  const [issuedRegistrationCode, setIssuedRegistrationCode] = useState(null);

  useFocusEffect(
    useCallback(() => {
      setStep(1);
      setHouseholdNumber('');
      setCode('');
      setShowKeypad(true);
      setIsLoading(false);
      setIsIssuingCode(false);
      setIssuedRegistrationCode(null);
    }, []),
  );

  const handleNumberPress = num => {
    if (step === 1) {
      setHouseholdNumber(prev => prev + num);
    } else if (step === 2) {
      if (code.length < 8) {
        setCode(prev => prev + num);
      }
    }
  };

  const handleDelete = () => {
    if (step === 1) {
      setHouseholdNumber(prev => prev.slice(0, -1));
    } else if (step === 2) {
      setCode(prev => prev.slice(0, -1));
    }
  };

  const handleNext = async () => {
    if (!householdNumber.trim()) {
      return;
    }

    setIsIssuingCode(true);

    try {
      // 호수로 등록 코드 발급
      const registrationCode = await issueRegistrationCode(householdNumber.trim());

      // 새로 발급된 등록 코드 저장 (사용자 안내용)
      setIssuedRegistrationCode(registrationCode);

      // 다음 단계로 이동하며 입력값 초기화
      setCode('');

      // 다음 단계로 이동
      setStep(2);
      setShowKeypad(true);
    } catch (error) {
      console.error('등록 코드 발급 실패:', error);

      let errorMessage = '등록 코드 발급에 실패했습니다. 다시 시도해주세요.';

      if (error.code === 'SERVER_ERROR') {
        errorMessage = error.details || '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
      } else if (error.code === 'BAD_REQUEST') {
        errorMessage = error.details?.message || error.message || '잘못된 호수입니다.';
      } else if (error.code === 'NOT_FOUND') {
        errorMessage = '호수를 찾을 수 없습니다.';
      } else if (error.code === 'CORS_ERROR') {
        errorMessage =
          'CORS 에러가 발생했습니다. 서버에서 CORS 설정이 필요하거나, 네이티브 앱에서 테스트해주세요.';
      } else if (error.code === 'NETWORK_ERROR') {
        if (error.message?.includes('timeout')) {
          errorMessage = '서버 응답 시간이 초과되었습니다. 네트워크 연결을 확인해주세요.';
        } else {
          errorMessage = '네트워크 연결에 실패했습니다. 인터넷 연결을 확인해주세요.';
        }
      } else if (error.response) {
        const status = error.response.status;
        const data = error.response.data;

        if (status === 500) {
          errorMessage =
            data?.error || data?.message || '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
        } else if (status === 400) {
          errorMessage = data?.message || '잘못된 호수입니다.';
        } else if (status === 404) {
          errorMessage = '호수를 찾을 수 없습니다.';
        } else {
          errorMessage =
            data?.message || data?.error || `등록 코드 발급에 실패했습니다. (${status})`;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert('등록 코드 발급 실패', errorMessage, [{ text: '확인' }]);
    } finally {
      setIsIssuingCode(false);
    }
  };

  const handleRegister = async () => {
    if (code.length !== 8 || !householdNumber.trim()) {
      return;
    }

    setIsLoading(true);

    try {
      // 1. API 호출하여 디바이스 등록 (FCM 토큰은 registerDevice 내부에서 자동 획득)
      const trimmedRoomNumber = householdNumber.trim();
      const registrationResult = await registerDevice({
        registrationCode: code,
        roomNumber: trimmedRoomNumber,
      });

      const rawRoomNumber =
        registrationResult?.roomNumber ?? registrationResult?.room_number ?? trimmedRoomNumber;
      const normalizedRoomNumber = rawRoomNumber ? String(rawRoomNumber).trim() : trimmedRoomNumber;
      const resolvedRoomId =
        registrationResult?.roomId ??
        registrationResult?.room_id ??
        mapRoomNumberToRoomId(normalizedRoomNumber);

      if (!resolvedRoomId) {
        throw new Error('roomId를 계산할 수 없습니다.');
      }

      // 2. 세대 정보 저장
      const unitInfo = {
        building: registrationResult?.building ?? 'A', // 필요시 동 번호도 입력받을 수 있음
        unit: normalizedRoomNumber,
        code: code,
        roomId: resolvedRoomId,
      };
      await setUnitInfo(unitInfo);

      // 3. 인덱스로 이동 (AsyncStorage 확인 후 자동으로 홈 화면 표시)
      router.replace('/');
    } catch (error) {
      console.error('등록 실패:', error);

      // 에러 메시지 표시
      let errorMessage = '등록에 실패했습니다. 다시 시도해주세요.';

      // 정규화된 에러 형식 또는 원본 axios error 모두 처리
      if (
        error.code === 'FCM_TOKEN_ERROR' ||
        error.code === 'NOT_REAL_DEVICE' ||
        error.code === 'NOTIFICATION_PERMISSION_DENIED' ||
        error.code === 'MISSING_PROJECT_ID' ||
        error.code === 'TOKEN_DATA_MISSING' ||
        error.code === 'FIREBASE_NOT_INITIALIZED'
      ) {
        // FCM 토큰 관련 에러
        errorMessage = error.details || error.message || 'FCM 토큰을 가져올 수 없습니다.';

        if (error.code === 'NOT_REAL_DEVICE') {
          errorMessage += '\n\n개발 빌드를 생성하여 테스트해주세요:\nnpx expo run:android';
        } else if (error.code === 'NOTIFICATION_PERMISSION_DENIED') {
          errorMessage += '\n\n설정에서 알림 권한을 허용해주세요.';
        } else if (error.code === 'MISSING_PROJECT_ID') {
          errorMessage += '\n\napp.json의 extra.eas.projectId를 확인해주세요.';
        } else if (error.code === 'FIREBASE_NOT_INITIALIZED') {
          // Firebase 초기화 에러는 이미 details에 해결 방법이 포함되어 있음
        }
      } else if (error.code === 'CORS_ERROR') {
        // CORS 에러
        errorMessage =
          'CORS 에러가 발생했습니다.\n\n' +
          '해결 방법:\n' +
          '1. 서버에서 CORS 설정 추가 (권장)\n' +
          '2. 네이티브 앱(Android/iOS)에서 테스트\n' +
          '3. 개발용 브라우저 확장 프로그램 사용';
      } else if (error.code === 'NETWORK_ERROR') {
        // 네트워크/타임아웃 에러
        if (error.message?.includes('timeout')) {
          errorMessage = '서버 응답 시간이 초과되었습니다. 네트워크 연결을 확인해주세요.';
        } else if (error.message?.includes('CORS')) {
          errorMessage =
            'CORS 에러가 발생했습니다. 서버에서 CORS 설정이 필요하거나, 네이티브 앱에서 테스트해주세요.';
        } else {
          errorMessage = '네트워크 연결에 실패했습니다. 인터넷 연결을 확인해주세요.';
        }
      } else if (error.response) {
        // 서버 에러 응답
        const status = error.response.status;
        const data = error.response.data;

        if (status === 400) {
          // 400 에러의 경우 서버가 보낸 상세 메시지 표시
          console.error('400 에러 상세:', data);
          if (data?.message) {
            errorMessage = data.message;
          } else if (data?.error) {
            errorMessage = data.error;
          } else if (typeof data === 'string') {
            errorMessage = data;
          } else {
            errorMessage = '잘못된 요청입니다. 입력 정보를 확인해주세요.';
          }
        } else if (status === 404) {
          errorMessage = '등록 코드를 찾을 수 없습니다.';
        } else if (status === 409) {
          errorMessage = '이미 등록된 디바이스입니다.';
        } else {
          errorMessage = data?.message || `등록에 실패했습니다. (${status})`;
        }
      } else if (error.message) {
        // 정규화된 에러 메시지
        errorMessage = error.message;
      }

      Alert.alert('등록 실패', errorMessage, [{ text: '확인' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    if (step === 2) {
      setStep(1);
      setCode('');
      setIssuedRegistrationCode(null);
      setShowKeypad(true); // 이전 단계로 이동 시 키패드 표시
    }
    // 첫 번째 단계에서는 뒤로가기 불가 (처음 실행 화면이므로)
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : insets.top}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.containerInner}>
            {/* 이전 버튼 (step 2일 때만) */}
            {step === 2 && (
              <Pressable onPress={handleBack} style={styles.backLink}>
                <MaterialCommunityIcons name="chevron-left" size={20} color="#F77735" />
                <Text style={styles.backLinkText}>이전</Text>
              </Pressable>
            )}

            <View style={[styles.content, { paddingHorizontal: Platform.OS === 'web' ? 120 : 24 }]}>
              {/* 입력 영역 */}
              <View style={styles.inputContainer}>
                <Text style={styles.headerTitle}>세대 정보 등록</Text>
                {step === 1 ? (
                  <>
                    <Text style={styles.prompt}>호수를 입력해주세요</Text>
                    <Pressable style={styles.inputField} onPress={() => setShowKeypad(true)}>
                      <View style={styles.inputFieldContent}>
                        {householdNumber ? (
                          <Text style={styles.inputNumber}>{householdNumber}</Text>
                        ) : (
                          <View style={styles.inputNumber} />
                        )}
                        <Text style={styles.inputUnit}>호</Text>
                      </View>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Text style={styles.prompt}>인증 코드를 입력해주세요</Text>
                    <Pressable style={styles.codeInputWrapper} onPress={() => setShowKeypad(true)}>
                      <View style={styles.codeInputContainer}>
                        {[...Array(8)].map((_, index) => (
                          <View
                            key={index}
                            style={[styles.codeDot, index < code.length && styles.codeDotFilled]}
                          />
                        ))}
                      </View>
                    </Pressable>
                    {issuedRegistrationCode && (
                      <View style={styles.codeNotice}>
                        <Text style={styles.codeNoticeLabel}>발급된 인증 코드</Text>
                        <Text style={styles.codeNoticeValue}>{issuedRegistrationCode}</Text>
                      </View>
                    )}
                  </>
                )}
              </View>

              {/* 숫자 키패드 */}
              {showKeypad && (
                <View style={styles.keypadContainer}>
                  {/* 1, 2, 3 */}
                  <View style={styles.keypadRow}>
                    {NUMBERS.slice(0, 3).map(num => (
                      <Pressable
                        key={num}
                        style={styles.keypadButton}
                        onPress={() => handleNumberPress(num)}
                      >
                        <Text style={styles.keypadButtonText}>{num}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {/* 4, 5, 6 */}
                  <View style={styles.keypadRow}>
                    {NUMBERS.slice(3, 6).map(num => (
                      <Pressable
                        key={num}
                        style={styles.keypadButton}
                        onPress={() => handleNumberPress(num)}
                      >
                        <Text style={styles.keypadButtonText}>{num}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {/* 7, 8, 9 */}
                  <View style={styles.keypadRow}>
                    {NUMBERS.slice(6, 9).map(num => (
                      <Pressable
                        key={num}
                        style={styles.keypadButton}
                        onPress={() => handleNumberPress(num)}
                      >
                        <Text style={styles.keypadButtonText}>{num}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {/* 0, delete */}
                  <View style={styles.keypadRow}>
                    <View style={styles.keypadSpacer} />
                    <Pressable
                      style={styles.keypadButton}
                      onPress={() => handleNumberPress('0')}
                    >
                      <Text style={styles.keypadButtonText}>0</Text>
                    </Pressable>
                    <Pressable style={styles.deleteButton} onPress={handleDelete}>
                      <MaterialCommunityIcons name="backspace-outline" size={20} color="#F77735" />
                    </Pressable>
                  </View>
                </View>
              )}

              {/* 하단 버튼 */}
              <View style={[styles.buttonContainer, { paddingBottom: Platform.OS === 'ios' ? 24 : Math.max(24, insets.bottom || 24) }]}>
                {step === 1 ? (
                  <BaseButton
                    variant="primary"
                    onPress={handleNext}
                    disabled={!householdNumber.trim() || isIssuingCode}
                    style={styles.button}
                  >
                    {isIssuingCode ? (
                      <View style={styles.loadingContainer}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      </View>
                    ) : (
                      '다음'
                    )}
                  </BaseButton>
                ) : (
                  <BaseButton
                    variant="primary"
                    onPress={handleRegister}
                    disabled={code.length !== 8 || isLoading}
                    style={styles.button}
                  >
                    {isLoading ? (
                      <View style={styles.loadingContainer}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      </View>
                    ) : (
                      '등록하기'
                    )}
                  </BaseButton>
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  containerInner: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: 32,
    minHeight: '100%',
  },
  content: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: 32,
    paddingBottom: 24,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#242424',
    marginBottom: 32,
    textAlign: 'center',
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 16,
    paddingLeft: 20,
  },
  backLinkText: {
    fontSize: 14,
    color: '#242424',
  },
  inputContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },
  prompt: {
    fontSize: 18,
    fontWeight: '600',
    color: '#242424',
    textAlign: 'center',
  },
  inputField: {
    width: '100%',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#F77735',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    minHeight: 56,
    justifyContent: 'center',
  },
  inputFieldContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  inputNumber: {
    flex: 1,
    fontSize: 18,
    color: '#242424',
    textAlign: 'center',
  },
  inputUnit: {
    fontSize: 18,
    color: '#BFBFBF',
    textAlign: 'right',
  },
  codeInputWrapper: {
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  codeInputContainer: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#BFBFBF',
    backgroundColor: '#FFFFFF',
  },
  codeDotFilled: {
    backgroundColor: '#242424',
    borderColor: '#242424',
  },
  codeNotice: {
    marginTop: 16,
    alignItems: 'center',
    gap: 4,
  },
  codeNoticeLabel: {
    fontSize: 14,
    color: '#6F6F6F',
  },
  codeNoticeValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F77735',
    letterSpacing: 2,
  },
  keypadContainer: {
    marginTop: 32,
    marginBottom: 24,
    gap: 8,
  },
  keypad: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  keypadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    position: 'relative',
    gap: 8,
  },
  keypadSpacer: {
    width: 52,
    height: 52,
  },
  keypadNumbers: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  keypadButton: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F77735',
    justifyContent: 'center',
    alignItems: 'center',
  },
  keypadButtonText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#242424',
  },
  deleteButton: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F77735',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonContainer: {
    marginTop: 'auto',
    paddingTop: 24,
  },
  button: {
    width: '100%',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
