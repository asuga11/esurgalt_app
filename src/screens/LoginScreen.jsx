import React, { useLayoutEffect, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text } from '../ui/Typography';
import Ionicons from '../ui/Ionicons';
import { useAuth } from '../context/AuthContext';
import CustomButton from '../components/CustomButton';
import FormInput from '../components/FormInput';
import ScreenWrapper from '../components/ScreenWrapper';
import InlineNotice from '../components/InlineNotice';
import ChoiceTabs from '../components/ChoiceTabs';

const logo = require('../../assets/esurgalt-logo.png');
const learnerRoles = [['suragch', 'Сурагч'], ['Student', 'Оюутан']];

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [role, setRole] = useState('suragch');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const university = role === 'Student';

  useLayoutEffect(() => {
    navigation.setOptions({ title: university ? 'Оюутан нэвтрэх' : 'Сурагч нэвтрэх' });
  }, [navigation, university]);

  const changeRole = (nextRole) => {
    if (pending.current || nextRole === role) return;
    setRole(nextRole);
    setIdentifier('');
    setPassword('');
    setShowPassword(false);
    setError('');
  };

  const handleLogin = async () => {
    if (pending.current) return;
    const loginName = identifier.trim();
    if (university ? !loginName : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginName)) {
      setError(university ? 'Нэвтрэх нэрээ оруулна уу.' : 'Зөв имэйл хаяг оруулна уу.');
      return;
    }
    if (!password.trim()) {
      setError('Нууц үгээ оруулна уу.');
      return;
    }
    pending.current = true;
    setLoading(true);
    setError('');
    try {
      await login(loginName, password, role);
    } catch (reason) {
      setError(reason?.message || 'Нэвтрэхэд алдаа гарлаа.');
    } finally {
      pending.current = false;
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper scroll centered>
      <View className="mx-auto w-full max-w-[440px] py-3">
        <Image source={logo} resizeMode="contain" accessible accessibilityLabel="e-Сургалт"
          style={{ width: 176, height: 44, alignSelf: 'center', marginBottom: 20 }} />
        <View className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <View className="p-5">
            <ChoiceTabs label="Нэвтрэх төрөл" options={learnerRoles} value={role} disabled={loading} onChange={changeRole} />
            <FormInput icon={university ? 'person-outline' : 'mail-outline'} label={university ? 'Нэвтрэх нэр' : 'Имэйл хаяг'} value={identifier}
              onChangeText={(value) => { setIdentifier(value); setError(''); }}
              placeholder={university ? 'Оюутны нэвтрэх нэр' : 'ner@example.mn'} keyboardType={university ? 'default' : 'email-address'}
              autoCapitalize="none" autoComplete={university ? 'username' : 'email'} editable={!loading} />
            <FormInput icon="lock-closed-outline" label="Нууц үг" value={password}
              onChangeText={(value) => { setPassword(value); setError(''); }}
              placeholder="Нууц үгээ оруулна уу" secureTextEntry={!showPassword} autoCapitalize="none"
              autoComplete="current-password" editable={!loading} returnKeyType="go" onSubmitEditing={handleLogin}
              accessory={(
                <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Нууц үг нуух' : 'Нууц үг харуулах'}
                  className="h-11 w-11 items-center justify-center" onPress={() => setShowPassword((value) => !value)}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#475569" />
                </Pressable>
              )} />
            <InlineNotice message={error} />
            <CustomButton title="Нэвтрэх" onPress={handleLogin} loading={loading} />
            {!university && <Pressable accessibilityRole="button" className="mt-1 min-h-[44px] justify-center self-end"
              onPress={() => navigation.navigate('ForgotPassword')}>
              <Text className="text-sm font-bold text-brand-800">Нууц үгээ мартсан уу?</Text>
            </Pressable>}
          </View>
        </View>
        {!university && <View className="mt-3 flex-row flex-wrap justify-center gap-x-5">
          <Pressable accessibilityRole="button" className="min-h-[44px] justify-center px-1" onPress={() => navigation.navigate('Register')}>
            <Text className="text-center text-sm font-bold text-brand-800">Бүртгүүлэх</Text>
          </Pressable>
          <Pressable accessibilityRole="button" className="min-h-[44px] justify-center px-1" onPress={() => navigation.navigate('Verification')}>
            <Text className="text-center text-sm font-bold text-brand-800">Имэйл баталгаажуулах</Text>
          </Pressable>
        </View>}
      </View>
    </ScreenWrapper>
  );
}
