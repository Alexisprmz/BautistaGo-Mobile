import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Image,
} from "react-native";
import { Colors } from "@bautistago/ui";
import { Icons } from "../components/Icons";
import { Header } from "../components/Header";
import { api, authStorage } from "../services/api";
import type { AuthUser } from "@bautistago/api-client";
import type { ScreenName } from "../types";

interface ProfileScreenProps {
  onNavigate: (screen: ScreenName) => void;
  onNotificationsPress?: () => void;
}

export function ProfileScreen({ onNavigate, onNotificationsPress }: ProfileScreenProps) {
  const [user, setUser] = useState<AuthUser | null>(authStorage.getUser());
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    phone?: string;
    email?: string;
    password?: string;
  }>({});

  useEffect(() => {
    return authStorage.subscribeUser(setUser);
  }, []);

  const handleNameChange = (val: string) => {
    setName(val);
    if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
  };

  const handlePhoneChange = (val: string) => {
    // Solo permitir dígitos numéricos y máximo 10
    const digitsOnly = val.replace(/\D/g, "").slice(0, 10);
    setPhone(digitsOnly);
    if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
  };

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
  };

  const handleLogin = async (loginEmail = email, loginPass = password) => {
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await api.auth.login(loginEmail.trim(), loginPass);
      authStorage.setSession(res.user, {
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      setSuccessMessage(`¡Bienvenido de vuelta, ${res.user.name}!`);
      onNavigate("menu");
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Credenciales incorrectas. Verifica tu correo y contraseña."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    const errors: { name?: string; phone?: string; email?: string; password?: string } = {};
    const trimmedName = name.trim();
    const cleanPhone = phone.replace(/\D/g, "");
    const trimmedEmail = email.trim().toLowerCase();

    // 1. Validación de Nombre
    if (!trimmedName) {
      errors.name = "Por favor ingresa tu nombre completo.";
    } else if (trimmedName.length < 3) {
      errors.name = "El nombre debe tener al menos 3 caracteres.";
    } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s.'-]+$/.test(trimmedName)) {
      errors.name = "El nombre solo puede contener letras y espacios.";
    }

    // 2. Validación de Teléfono (10 dígitos en México)
    if (!cleanPhone) {
      errors.phone = "El teléfono es obligatorio para contactarte al entregar tus carnitas.";
    } else if (cleanPhone.length !== 10) {
      errors.phone = `El teléfono debe tener exactamente 10 dígitos (llevas ${cleanPhone.length}).`;
    }

    // 3. Validación de Correo electrónico
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!trimmedEmail) {
      errors.email = "Por favor ingresa tu correo electrónico.";
    } else if (!emailRegex.test(trimmedEmail)) {
      errors.email = "Ingresa un correo electrónico válido (ej. cliente@bautistago.mx).";
    }

    // 4. Validación de Contraseña
    if (!password) {
      errors.password = "Por favor ingresa una contraseña.";
    } else if (password.length < 6) {
      errors.password = "La contraseña debe tener al menos 6 caracteres.";
    } else if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = "La contraseña debe contener al menos una letra y un número.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage("Por favor corrige los campos marcados en rojo.");
      return;
    }

    setFieldErrors({});
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await api.auth.register({
        name: trimmedName,
        email: trimmedEmail,
        password,
        phone: cleanPhone,
      });
      authStorage.setSession(res.user, {
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      setSuccessMessage(`¡Cuenta creada exitosamente! Bienvenido, ${res.user.name}.`);
      onNavigate("menu");
    } catch (err: any) {
      setErrorMessage(
        err?.message || "No se pudo crear la cuenta. Es posible que el correo ya esté registrado."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    const tokens = authStorage.getTokens();
    if (tokens?.refreshToken) {
      try {
        await api.auth.logout(tokens.refreshToken);
      } catch (err) {
        console.warn("Logout error:", err);
      }
    }
    authStorage.setSession(null, null);
    setSuccessMessage("Sesión cerrada correctamente.");
    setErrorMessage(null);
  };

  return (
    <View style={styles.container}>
      {user && (
        <Header
          onAddressPress={() => onNavigate("checkout")}
          onNotificationsPress={onNotificationsPress}
          onProfilePress={() => {}}
        />
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner de Mensajes (Éxito o Error) */}
        {errorMessage && (
          <View style={styles.errorBanner}>
            <Icons.Close size={16} color={Colors.primary} />
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        )}

        {successMessage && (
          <View style={styles.successBanner}>
            <Icons.CheckCircle size={16} color={Colors.emerald} />
            <Text style={styles.successBannerText}>{successMessage}</Text>
          </View>
        )}

        {user ? (
          /* ============================================================ */
          /* VISTA: USUARIO AUTENTICADO                                   */
          /* ============================================================ */
          <>
            {/* Cabecera del Perfil */}
            <View style={styles.profileHeader}>
              <View style={styles.largeAvatarCircle}>
                <Icons.AccountCircle size={52} color={Colors.gold} />
                <View style={styles.badgeOnline}>
                  <View style={styles.badgeOnlineDot} />
                </View>
              </View>
              <Text style={styles.profileName}>{user.name}</Text>
              <Text style={styles.profileEmail}>{user.email}</Text>
              <View style={styles.memberPill}>
                <Icons.Star size={13} color={Colors.gold} />
                <Text style={styles.memberPillText}>Cliente Frecuente Bautista</Text>
              </View>
            </View>

            {/* Tarjeta de Información de Cuenta */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Icons.User size={18} color={Colors.primary} />
                  <Text style={styles.cardTitle}>Datos de Cuenta</Text>
                </View>
                <View style={styles.verifiedTag}>
                  <Icons.Check size={12} color={Colors.emerald} />
                  <Text style={styles.verifiedTagText}>Verificada</Text>
                </View>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Nombre</Text>
                <Text style={styles.infoVal}>{user.name}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Correo</Text>
                <Text style={styles.infoVal}>{user.email}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Teléfono</Text>
                <Text style={styles.infoVal}>{user.phone || "415-123-4567"}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Rol de Usuario</Text>
                <Text style={styles.infoValRole}>{user.role}</Text>
              </View>
            </View>

            {/* Tarjeta de Dirección Predeterminada */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Icons.Pin size={18} color={Colors.primary} />
                  <Text style={styles.cardTitle}>Dirección de Entrega</Text>
                </View>
                <TouchableOpacity onPress={() => onNavigate("checkout")}>
                  <Text style={styles.linkText}>Cambiar</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.addressCard}>
                <View style={styles.addressIconCircle}>
                  <Icons.Pin size={20} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.addressTitle}>Casa (Predeterminada)</Text>
                  <Text style={styles.addressSubtitle}>Calle Los Laureles #234, Col. Del Valle</Text>
                  <Text style={styles.addressNote}>📍 San Miguel de Allende, Gto.</Text>
                </View>
              </View>
            </View>

            {/* Accesos Rápidos */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Accesos Rápidos</Text>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => onNavigate("menu")}
                activeOpacity={0.7}
              >
                <View style={[styles.actionIcon, { backgroundColor: Colors.primaryLight }]}>
                  <Icons.Utensils size={18} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>Ir al Menú del Cazo</Text>
                  <Text style={styles.actionSub}>Pedir carnitas calientitas por kilo o tacos</Text>
                </View>
                <Icons.ArrowRight size={14} color={Colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => onNavigate("history")}
                activeOpacity={0.7}
              >
                <View style={[styles.actionIcon, { backgroundColor: Colors.blueLight }]}>
                  <Icons.Receipt size={18} color={Colors.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>Historial de Pedidos</Text>
                  <Text style={styles.actionSub}>Revisar comandas anteriores y recibos</Text>
                </View>
                <Icons.ArrowRight size={14} color={Colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => onNavigate("tracking")}
                activeOpacity={0.7}
              >
                <View style={[styles.actionIcon, { backgroundColor: Colors.goldLight }]}>
                  <Icons.Motorcycle size={18} color={Colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>Rastreo en Vivo</Text>
                  <Text style={styles.actionSub}>Ver ubicación de tu repartidor y cazo</Text>
                </View>
                <Icons.ArrowRight size={14} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Botón Cerrar Sesión */}
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
              <Icons.Logout size={18} color={Colors.primary} />
              <Text style={styles.logoutBtnText}>Cerrar Sesión</Text>
            </TouchableOpacity>
          </>
        ) : (
          /* ============================================================ */
          /* VISTA: LOGIN / REGISTRO CON BACKEND                          */
          /* ============================================================ */
          <View style={styles.authContainer}>
            {/* Header de Autenticación */}
            <View style={styles.authHeader}>
              <Image
                source={require("../../assets/logo.jpg")}
                style={styles.authLogo}
              />
              <Text style={styles.authBrand}>
                Bautista<Text style={{ color: Colors.primary }}>Go</Text>
              </Text>
              <Text style={styles.authSubtitle}>
                {authMode === "login"
                  ? "Inicia sesión para pedir carnitas recién salidas del cazo"
                  : "Crea tu cuenta de cliente en segundos"}
              </Text>
            </View>

            {/* Selector de Pestañas (Tabs) */}
            <View style={styles.tabSelector}>
              <TouchableOpacity
                style={[styles.tabButton, authMode === "login" && styles.tabButtonActive]}
                onPress={() => {
                  setAuthMode("login");
                  setErrorMessage(null);
                }}
                activeOpacity={0.8}
              >
                <Icons.Lock
                  size={16}
                  color={authMode === "login" ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    authMode === "login" && styles.tabButtonTextActive,
                  ]}
                >
                  Iniciar Sesión
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabButton, authMode === "register" && styles.tabButtonActive]}
                onPress={() => {
                  setAuthMode("register");
                  setErrorMessage(null);
                }}
                activeOpacity={0.8}
              >
                <Icons.User
                  size={16}
                  color={authMode === "register" ? Colors.primary : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    authMode === "register" && styles.tabButtonTextActive,
                  ]}
                >
                  Registrarme
                </Text>
              </TouchableOpacity>
            </View>

            {/* Formulario */}
            <View style={styles.card}>
              {authMode === "register" && (
                <>
                  <Text style={styles.inputLabel}>Nombre completo</Text>
                  <View style={[styles.inputWrapper, fieldErrors.name && styles.inputWrapperError]}>
                    <Icons.User size={18} color={fieldErrors.name ? Colors.primary : Colors.textMuted} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ej. Juan Pérez"
                      placeholderTextColor={Colors.textMuted}
                      value={name}
                      onChangeText={handleNameChange}
                    />
                  </View>
                  {fieldErrors.name && <Text style={styles.fieldErrorText}>{fieldErrors.name}</Text>}

                  <Text style={styles.inputLabel}>Teléfono móvil (10 dígitos)</Text>
                  <View style={[styles.inputWrapper, fieldErrors.phone && styles.inputWrapperError]}>
                    <Icons.Phone size={18} color={fieldErrors.phone ? Colors.primary : Colors.textMuted} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ej. 4151234567"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={phone}
                      onChangeText={handlePhoneChange}
                    />
                  </View>
                  {fieldErrors.phone && <Text style={styles.fieldErrorText}>{fieldErrors.phone}</Text>}
                </>
              )}

              <Text style={styles.inputLabel}>Correo electrónico</Text>
              <View style={[styles.inputWrapper, fieldErrors.email && styles.inputWrapperError]}>
                <Icons.Mail size={18} color={fieldErrors.email ? Colors.primary : Colors.textMuted} />
                <TextInput
                  style={styles.textInput}
                  placeholder="cliente@bautistago.mx"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={handleEmailChange}
                />
              </View>
              {fieldErrors.email && <Text style={styles.fieldErrorText}>{fieldErrors.email}</Text>}

              <Text style={styles.inputLabel}>
                {authMode === "register" ? "Contraseña (letras y números, mín. 6)" : "Contraseña"}
              </Text>
              <View style={[styles.inputWrapper, fieldErrors.password && styles.inputWrapperError]}>
                <Icons.Lock size={18} color={fieldErrors.password ? Colors.primary : Colors.textMuted} />
                <TextInput
                  style={styles.textInput}
                  placeholder="••••••••"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={handlePasswordChange}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={{ padding: 4 }}
                >
                  {showPassword ? (
                    <Icons.EyeOff size={18} color={Colors.textMuted} />
                  ) : (
                    <Icons.Eye size={18} color={Colors.textMuted} />
                  )}
                </TouchableOpacity>
              </View>
              {fieldErrors.password && <Text style={styles.fieldErrorText}>{fieldErrors.password}</Text>}

              {/* Botón Principal */}
              <TouchableOpacity
                style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                onPress={() => (authMode === "login" ? handleLogin() : handleRegister())}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>
                      {authMode === "login" ? "Entrar a BautistaGo" : "Crear mi Cuenta"}
                    </Text>
                    <Icons.ArrowRight size={16} color="#FFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primaryLight,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(200, 29, 37, 0.2)",
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    color: Colors.primary,
    fontWeight: "700",
  },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.emeraldLight,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(5, 150, 105, 0.2)",
  },
  successBannerText: {
    flex: 1,
    fontSize: 12,
    color: Colors.emerald,
    fontWeight: "700",
  },
  /* Perfil Autenticado */
  profileHeader: {
    alignItems: "center",
    paddingVertical: 12,
  },
  largeAvatarCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: Colors.goldLight,
    borderWidth: 3,
    borderColor: Colors.gold,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    position: "relative",
  },
  badgeOnline: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeOnlineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.emerald,
  },
  profileName: {
    fontSize: 20,
    fontWeight: "900",
    color: Colors.text,
  },
  profileEmail: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
    textAlign: "center",
  },
  memberPill: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.goldLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(217, 119, 6, 0.2)",
  },
  memberPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.gold,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.text,
  },
  verifiedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.emeraldLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedTagText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.emerald,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  infoLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  infoVal: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.text,
  },
  infoValRole: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.primary,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  addressCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.background,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  addressIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  addressTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.text,
  },
  addressSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  addressNote: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  linkText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.blue,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.text,
  },
  actionSub: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  logoutBtn: {
    backgroundColor: Colors.primaryLight,
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 6,
  },
  logoutBtnText: {
    color: Colors.primary,
    fontWeight: "900",
    fontSize: 13,
  },
  /* Formulario de Autenticación */
  authContainer: {
    gap: 14,
  },
  authHeader: {
    alignItems: "center",
    paddingVertical: 16,
  },
  authLogo: {
    width: 68,
    height: 68,
    borderRadius: 20,
    marginBottom: 8,
  },
  authBrand: {
    fontSize: 26,
    fontWeight: "900",
    color: Colors.text,
  },
  authSubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 20,
  },
  tabSelector: {
    flexDirection: "row",
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: Colors.primaryLight,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textMuted,
  },
  tabButtonTextActive: {
    color: Colors.primary,
    fontWeight: "900",
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "web" ? 10 : 8,
  },
  inputWrapperError: {
    borderColor: Colors.primary,
    backgroundColor: "rgba(200, 29, 37, 0.04)",
  },
  fieldErrorText: {
    fontSize: 11,
    color: Colors.primary,
    fontWeight: "700",
    marginTop: 4,
    marginLeft: 4,
    marginBottom: 4,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.text,
    outlineStyle: "none" as any,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  primaryBtnText: {
    color: "#FFF",
    fontWeight: "900",
    fontSize: 14,
  },
  demoBox: {
    backgroundColor: Colors.goldLight,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(217, 119, 6, 0.25)",
  },
  demoBoxHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  demoBoxTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: Colors.gold,
  },
  demoBoxDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  demoCredentialsRow: {
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderRadius: 8,
    padding: 8,
    gap: 4,
    marginBottom: 10,
  },
  demoCredentialText: {
    fontSize: 11,
    color: Colors.text,
  },
  quickLoginBtn: {
    backgroundColor: "#FFF",
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.gold,
  },
  quickLoginBtnText: {
    color: Colors.gold,
    fontWeight: "800",
    fontSize: 12,
  },
});
