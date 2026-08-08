import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { API_BASE_URL } from "../config";
import { colors, spacing } from "../theme";

export function SignInScreen() {
  const { signIn, expiredMessage } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.isAuthFailure ? "Wrong email or password." : err.message);
      } else {
        setError("Sign in failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const disabled = submitting || email.trim() === "" || password === "";

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sensor Monitor</Text>
      <Text style={styles.subtitle}>{API_BASE_URL}</Text>

      {expiredMessage ? (
        <Text style={styles.notice} testID="session-notice">
          {expiredMessage}
        </Text>
      ) : null}

      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        testID="email-input"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={colors.textMuted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={() => {
          if (!disabled) void onSubmit();
        }}
        testID="password-input"
      />

      {error ? (
        <Text style={styles.error} testID="signin-error">
          {error}
        </Text>
      ) : null}

      <Pressable
        style={[styles.button, disabled && styles.buttonDisabled]}
        disabled={disabled}
        onPress={() => void onSubmit()}
        testID="signin-button"
      >
        {submitting ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <Text style={styles.buttonLabel}>Sign in</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderRadius: 10,
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  container: {
    alignSelf: "center",
    gap: spacing.sm,
    justifyContent: "center",
    maxWidth: 420,
    padding: spacing.lg,
    width: "100%",
  },
  error: {
    color: colors.critical,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.text,
    padding: spacing.md,
  },
  notice: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    color: colors.warning,
    padding: spacing.sm,
  },
  subtitle: {
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "800",
  },
});
