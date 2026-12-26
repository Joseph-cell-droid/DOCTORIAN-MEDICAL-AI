import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mail, Lock, User, LogIn, UserPlus, X, Stethoscope, 
  Fingerprint, ShieldCheck, ArrowLeft, CheckCircle2, 
  AlertCircle, Eye, EyeOff, KeyRound, Shield,
  Check, ChevronRight, Sparkles, RefreshCw, Phone,
  Copy, Download, MessageSquare, ShieldAlert
} from 'lucide-react';
import { api, User as UserType, setInMemoryAuthToken } from '../api';
import { watch2FAChallengeOnSocket } from '../utils/neuralClient';
import { startAuthentication } from '@simplewebauthn/browser';
import { signInWithSocial, googleProvider, githubProvider, facebookProvider } from '../firebase';
import { PasswordStrengthIndicator } from './PasswordStrengthIndicator';
import { DoctorianLoader } from './DoctorianLoader';
import {
  validatePasswordStrength,
  solveRegistrationPow,
  isDisposableEmail,
  isValidClinicianLicense,
  isWeakSecurityPin,
  generateStrongPassword
} from '../utils/security';
import {
  generateOfflineHumanChallenge,
  verifyHumanChallengeAnswerLocally,
  saveOfflinePendingSignup,
  type HumanChallengeFormat,
  type HumanChallengePayload
} from '../utils/humanVerification';
import { Logo } from './Logo';
import { useAppLanguage } from '../utils/translations';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserType, isSignUp?: boolean) => void;
  initialView?: AuthView;
  actionToAuthorize?: 'ADMIN_ACCESS' | 'SOS_TRIGGER' | null;
  onAuthorizeSuccess?: () => void;
}

type AuthView = 'login' | 'signup' | 'forgot-password' | 'verify-code' | 'reset-password' | 'authorize' | 'recovery-keys' | 'two-factor';

export const AuthModal: React.FC<AuthModalProps> = ({ 
  isOpen, 
  onClose, 
  onSuccess, 
  initialView = 'login',
  actionToAuthorize = null,
  onAuthorizeSuccess
}) => {
  const [, , t] = useAppLanguage();
  const [view, setView] = useState<AuthView>(initialView);
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  const [authMethod, setAuthMethod] = useState<'password' | 'biometric'>('password');
  const [portalType, setPortalType] = useState<'user' | 'doctor' | 'admin'>('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [signupRole, setSignupRole] = useState<'user' | 'doctor' | 'admin'>('user');
  const [signupSpecialty, setSignupSpecialty] = useState('Cardiology');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupLicense, setSignupLicense] = useState('');
  const [signupPin, setSignupPin] = useState('');
  const [humanFormat, setHumanFormat] = useState<HumanChallengeFormat>('math');
  const [regChallenge, setRegChallenge] = useState<HumanChallengePayload | null>(null);
  const [puzzleAnswer, setPuzzleAnswer] = useState('');
  const [sliderValue, setSliderValue] = useState(0);
  const [humanVerifiedLocally, setHumanVerifiedLocally] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [biometricSuccess, setBiometricSuccess] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [recoveryChannel, setRecoveryChannel] = useState<'sms' | 'email'>('email');
  const [forgotPreviewVerifyLink, setForgotPreviewVerifyLink] = useState<string | null>(null);
  const [isSendingMagicLink, setIsSendingMagicLink] = useState(false);
  const [recoveryVerifyMode, setRecoveryVerifyMode] = useState<'otp' | 'backup_code'>('otp');
  const [backupKeyInput, setBackupKeyInput] = useState('');
  const [maskedPhoneNotice, setMaskedPhoneNotice] = useState<string | null>(null);
  const [forgotPreviewCode, setForgotPreviewCode] = useState<string | null>(null);
  const [backupKeysAvailable, setBackupKeysAvailable] = useState<boolean>(true);
  const [issuedRecoveryCodes, setIssuedRecoveryCodes] = useState<string[] | null>(null);
  const [pendingSignedUpUser, setPendingSignedUpUser] = useState<UserType | null>(null);
  const [savedBackupKeysAck, setSavedBackupKeysAck] = useState(false);
  const [copiedBackupKeys, setCopiedBackupKeys] = useState(false);
  const [resetAttempts, setResetAttempts] = useState(0);
  const [isResetLockedOut, setIsResetLockedOut] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showTermsOverlay, setShowTermsOverlay] = useState<'terms' | 'privacy' | null>(null);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<{
    challengeId: string;
    email: string;
    role?: string;
    previewCode?: string;
    activeTrustedDevicesCount?: number;
    flow: 'login' | 'signup';
  } | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  const loadRegistrationChallenge = async (targetFormat: HumanChallengeFormat = humanFormat) => {
    setHumanVerifiedLocally(false);
    setPuzzleAnswer('');
    setSliderValue(0);
    try {
      const ch = await api.auth.getRegisterChallenge(targetFormat);
      setRegChallenge(ch);
    } catch {
      const offlineCh = await generateOfflineHumanChallenge(targetFormat);
      setRegChallenge(offlineCh);
    }
  };

  useEffect(() => {
    if (isOpen && view === 'signup') {
      void loadRegistrationChallenge(humanFormat);
    }
  }, [isOpen, view]);

  useEffect(() => {
    let active = true;
    if (!regChallenge || !puzzleAnswer.trim()) {
      setHumanVerifiedLocally(false);
      return;
    }
    verifyHumanChallengeAnswerLocally(regChallenge, puzzleAnswer).then((res) => {
      if (active) setHumanVerifiedLocally(res.ok);
    });
    return () => {
      active = false;
    };
  }, [regChallenge, puzzleAnswer]);

  useEffect(() => {
    if (isOpen && initialView) {
      setView(initialView);
      setTwoFactorChallenge(null);
      setTwoFactorCode('');
      setForgotPreviewCode(null);
      setError(null);
      setSuccessMessage(null);
    }
  }, [isOpen, initialView]);

  const finishVerifiedModalAuth = async (user: UserType, flow: 'login' | 'signup') => {
    if (flow === 'login') {
      if (
        portalType === 'doctor' &&
        !['doctor', 'nurse', 'laboratory', 'pharmacist', 'hospital_admin', 'system_admin', 'admin'].includes(user.role)
      ) {
        await api.auth.logout();
        throw new Error('Access Denied: This account is registered as a Patient. Please use the Patient Sign In portal.');
      }
      if (portalType === 'admin' && user.email?.toLowerCase() !== 'josephhaxzy@gmail.com') {
        await api.auth.logout();
        throw new Error('Access Denied: Exclusive Admin policy permits only Josephhaxzy@gmail.com to enter the Administrative Node.');
      }
    }
    if (flow === 'signup' && Array.isArray((user as any).recoveryCodes) && (user as any).recoveryCodes.length > 0) {
      setIssuedRecoveryCodes((user as any).recoveryCodes);
      setPendingSignedUpUser(user);
      setSavedBackupKeysAck(false);
      setCopiedBackupKeys(false);
      setTwoFactorChallenge(null);
      setSuccessMessage('Account provisioned! Save your 8 Emergency Backup Recovery Keys now.');
      setView('recovery-keys');
      return;
    }
    setSuccessMessage(flow === 'signup' ? 'Account verified! Welcome to Doctorian.' : `Welcome back, ${user.displayName || user.email}!`);
    await new Promise((resolve) => setTimeout(resolve, 450));
    setTwoFactorChallenge(null);
    onSuccess(user, flow === 'signup');
    onClose();
  };

  useEffect(() => {
    if (!isOpen || view !== 'two-factor' || !twoFactorChallenge?.challengeId) return;
    watch2FAChallengeOnSocket(twoFactorChallenge.challengeId);
    let stopped = false;

    const checkStatus = async () => {
      if (stopped) return;
      try {
        const res = await api.auth.get2FAStatus(twoFactorChallenge.challengeId);
        if (stopped) return;
        if (res.status === 'denied') {
          setError(res.message || 'Sign-in attempt was denied from your trusted device.');
          setTwoFactorChallenge(null);
          setView('login');
        } else if (res.pendingVerification) {
          setSuccessMessage(res.message || 'Clinician account verified and awaiting Hospital Admin approval.');
          setTwoFactorChallenge(null);
          setView('login');
        } else if (res.user && (res.status === 'approved' || res.status === 'verified')) {
          await finishVerifiedModalAuth(res.user, twoFactorChallenge.flow);
        }
      } catch (err: any) {
        if (!stopped && err?.message) {
          setError(err.message);
        }
      }
    };

    const onResolved = (ev: Event) => {
      const detail = (ev as CustomEvent<{ challengeId?: string; status?: string }>).detail;
      if (detail?.challengeId !== twoFactorChallenge.challengeId) return;
      if (detail.status === 'denied') {
        setError('Sign-in attempt was denied and blocked from your trusted device.');
        setTwoFactorChallenge(null);
        setView('login');
      } else {
        void checkStatus();
      }
    };

    window.addEventListener('doctorian-2fa-resolved', onResolved);
    const poll = window.setInterval(() => void checkStatus(), 2500);
    return () => {
      stopped = true;
      window.removeEventListener('doctorian-2fa-resolved', onResolved);
      window.clearInterval(poll);
    };
  }, [isOpen, view, twoFactorChallenge]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('resetToken');
    if (token) {
      setResetToken(token);
      setView('reset-password');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // WebAuthn / Biometric handler
  const handleBiometricAuth = async () => {
    let authEmail = email;
    if (view === 'authorize' && !authEmail) {
      const cachedVal = localStorage.getItem("medical_user");
      if (cachedVal) {
        try {
          const userObj = JSON.parse(cachedVal);
          if (userObj && userObj.email) {
            authEmail = userObj.email;
          }
        } catch (e) {
          console.error("Failed parsing cached user email:", e);
        }
      }
    }

    if (!authEmail && view !== 'authorize') {
      setError('Please enter your account email address first to initiate biometric verification.');
      return;
    }

    setIsBiometricLoading(true);
    setError(null);
    setBiometricSuccess(false);
    
    try {
      if (!authEmail || typeof window === 'undefined' || !window.PublicKeyCredential) {
        throw new Error('Hardware WebAuthn passkeys are not available. Please sign in with your verified credentials.');
      }

      const { options, userId } = await api.auth.webauthn.loginOptions(authEmail);
      const challengeData = options || (await api.auth.webauthn.loginOptions(authEmail));
      const asseResp = await startAuthentication({ optionsJSON: challengeData });
      const verification = await api.auth.webauthn.loginVerify(asseResp, userId, authEmail);

      if (!verification.verified) {
        throw new Error('Biometric hardware verification was not accepted.');
      }

      setBiometricSuccess(true);
      const userObj = verification.user;
      if (view === 'authorize') {
        setSuccessMessage('Identity verified with Secure Hardware Enclave.');
        await new Promise((resolve) => setTimeout(resolve, 900));
        onAuthorizeSuccess?.();
        onClose();
        return;
      }

      setSuccessMessage(`Welcome back, ${userObj.displayName || 'User'}!`);
      await new Promise((resolve) => setTimeout(resolve, 900));
      onSuccess(userObj);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Biometric verification failed. Please sign in with password.');
    } finally {
      setIsBiometricLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (view === 'login') {
        const authRes = (await api.auth.login(email, password)) as any;
        if (authRes.requireTwoWayVerification) {
          setTwoFactorChallenge({
            challengeId: authRes.challengeId,
            email: authRes.email || email,
            role: authRes.role,
            previewCode: authRes.previewCode,
            activeTrustedDevicesCount: authRes.activeTrustedDevicesCount,
            flow: 'login'
          });
          setTwoFactorCode('');
          setSuccessMessage(
            authRes.activeTrustedDevicesCount > 0
              ? `Verification alert pushed to ${authRes.activeTrustedDevicesCount} active device(s) for ${authRes.email || email}.`
              : `Enter the 6-digit verification code dispatched to ${authRes.email || email}.`
          );
          setView('two-factor');
          return;
        }
        const user: UserType = authRes;
        
        // Enforce role-portal separation
        if (portalType === 'doctor') {
          if (user.role !== 'doctor' && user.role !== 'nurse' && user.role !== 'admin') {
            await api.auth.logout();
            throw new Error("Access Denied: This account is registered as a Patient. Please use the Patient Sign In portal.");
          }
          setSuccessMessage(`Clinician credentials verified. Loading clinical workstation...`);
          await new Promise(resolve => setTimeout(resolve, 600));
        } else if (portalType === 'admin') {
          if (user.email?.toLowerCase() !== 'josephhaxzy@gmail.com') {
            await api.auth.logout();
            throw new Error("Access Denied: Exclusive Admin policy permits only Josephhaxzy@gmail.com to enter the Administrative Node.");
          }
          setSuccessMessage(`Account verified. Proceeding to Two-Step Admin Security Gate...`);
          await new Promise(resolve => setTimeout(resolve, 600));
        } else {
          setSuccessMessage(`Welcome back! Loading secure health portal...`);
          await new Promise(resolve => setTimeout(resolve, 600));
        }
        
        onSuccess(user);
        onClose();
      } else if (view === 'signup') {
        if (signupRole === 'admin') {
          throw new Error("Security Policy: Public Administrator signups are blocked. Contact a System Administrator.");
        }
        if (isDisposableEmail(email)) {
          throw new Error("Disposable or test email domains are blocked to stop fake registrations.");
        }
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match. Please verify both passwords.");
        }
        const evalRes = validatePasswordStrength(password, { email, fullName: displayName });
        if (!evalRes.isStrong) {
          throw new Error(`Password must meet all security requirements: ${evalRes.missingRequirements.join(', ')}.`);
        }
        if (isWeakSecurityPin(signupPin)) {
          throw new Error("Choose a stronger 6-digit Security PIN (avoid sequences like 123456 or repeated digits like 111111).");
        }
        if (signupRole === 'doctor' && !isValidClinicianLicense(signupLicense)) {
          throw new Error("Valid medical license format required (e.g. UMDPC-MD-12345, UNMC-RN-4567, AHPC-LAB-3310, PSU-PH-2209).");
        }
        if (!regChallenge || !puzzleAnswer.trim()) {
          throw new Error("Please solve the Anti-Bot Human Verification challenge first.");
        }
        const localHumanCheck = await verifyHumanChallengeAnswerLocally(regChallenge, puzzleAnswer);
        if (!localHumanCheck.ok) {
          throw new Error("Human verification answer does not match. Please verify the format challenge and retry.");
        }
        if (!agreedToTerms) {
          throw new Error("Please accept the Terms of Service & Clinical Privacy Agreement to proceed.");
        }

        const powNonce = await solveRegistrationPow(
          regChallenge.challengeId,
          regChallenge.salt,
          regChallenge.difficulty
        );

        const formattedName = signupRole === 'doctor' && !displayName.toLowerCase().startsWith('dr.')
          ? `Dr. ${displayName}`
          : displayName;

        const signupExtraPayload = {
          licenseNumber: signupRole === 'doctor' ? signupLicense.trim().toUpperCase() : undefined,
          specialty: signupRole === 'doctor' ? signupSpecialty : undefined,
          securityPin: signupPin.trim(),
          challengeId: regChallenge.challengeId,
          powNonce,
          puzzleAnswer: localHumanCheck.normalizedAnswer || puzzleAnswer.trim(),
          honeypot,
          challengeSalt: regChallenge.salt,
          expectedAnswerHash: regChallenge.expectedAnswerHash
        };

        if (api.isOffline()) {
          saveOfflinePendingSignup({
            id: `off_reg_${Date.now()}`,
            email: email.trim().toLowerCase(),
            displayName: formattedName,
            role: signupRole === 'doctor' ? 'doctor' : 'patient',
            phone: signupPhone,
            createdAt: new Date().toISOString(),
            humanChallengeFormat: regChallenge.format,
            humanVerifiedOffline: true,
            payload: signupExtraPayload
          });
          setSuccessMessage(
            `Human verification (${regChallenge.format.replace('_', ' ')}) passed offline! Your registration for ${email.trim()} is queued securely and ready once online.`
          );
          return;
        }

        const signupRes = (await api.auth.signup(
          email,
          password,
          formattedName,
          signupRole === 'doctor' ? 'doctor' : 'patient',
          signupPhone,
          signupExtraPayload
        )) as any;

        if (signupRes.requireTwoWayVerification) {
          setTwoFactorChallenge({
            challengeId: signupRes.challengeId,
            email: signupRes.email || email,
            role: signupRes.role,
            previewCode: signupRes.previewCode,
            activeTrustedDevicesCount: signupRes.activeTrustedDevicesCount,
            flow: 'signup'
          });
          setTwoFactorCode('');
          setSuccessMessage(`Two-Way Verification Code dispatched to ${signupRes.email || email}.`);
          setView('two-factor');
          return;
        }
        const user: UserType = signupRes;

        if (user.status === 'pending_verification') {
          setSuccessMessage(
            user.pendingMessage ||
              'Clinician account registered and quarantined pending Hospital Admin license approval.'
          );
          loadRegistrationChallenge();
          return;
        }

        if (Array.isArray((user as any).recoveryCodes) && (user as any).recoveryCodes.length > 0) {
          setIssuedRecoveryCodes((user as any).recoveryCodes);
          setPendingSignedUpUser(user);
          setSavedBackupKeysAck(false);
          setCopiedBackupKeys(false);
          setSuccessMessage('Account provisioned! Save your 8 Emergency Backup Recovery Keys now.');
          setView('recovery-keys');
          return;
        }

        setSuccessMessage('Account provisioned and verified! Welcome to Doctorian.');
        await new Promise(resolve => setTimeout(resolve, 700));
        onSuccess(user, true);
        onClose();
      } else if (view === 'forgot-password') {
        setResetAttempts(0);
        setIsResetLockedOut(false);
        setResetCode('');
        setBackupKeyInput('');
        setForgotPreviewCode(null);
        const res = await api.auth.forgotPassword(email.trim(), recoveryChannel);
        setMaskedPhoneNotice(res.maskedPhone || null);
        setForgotPreviewCode(res.previewCode || null);
        setForgotPreviewVerifyLink(res.previewVerifyLink || null);
        setBackupKeysAvailable(Boolean(res.backupCodesConfigured ?? true));
        setSuccessMessage(res.message || `Gmail recovery link & code issued for ${email}`);
        setTimeout(() => setView('verify-code'), 500);
      } else if (view === 'verify-code') {
        if (isResetLockedOut && recoveryVerifyMode === 'otp') {
          throw new Error("OTP verification is locked. Switch to Backup Recovery Key or escalate to your Facility Administrator.");
        }
        const credentialValue = recoveryVerifyMode === 'backup_code' ? backupKeyInput.trim() : resetCode.trim();
        if (recoveryVerifyMode === 'otp' && (!credentialValue || credentialValue.length < 6)) {
          throw new Error("Please enter the complete 6-digit verification code.");
        }
        if (recoveryVerifyMode === 'backup_code' && credentialValue.length < 8) {
          throw new Error("Please enter your complete single-use Emergency Backup Key (e.g. 4821-9304).");
        }

        try {
          const res = await api.auth.verifyResetCode(email.trim(), credentialValue, recoveryVerifyMode);
          if (!res?.token) throw new Error("Invalid recovery token received.");
          setResetToken(res.token);
          setPassword('');
          setConfirmPassword('');
          setIsResetLockedOut(false);
          setForgotPreviewCode(null);
          setSuccessMessage(
            recoveryVerifyMode === 'backup_code'
              ? `Emergency Backup Key verified (${res.remainingBackupKeys ?? 0} key(s) left). Create your strong new password.`
              : "Verification code confirmed! Create your strong new password."
          );
          setTimeout(() => setView('reset-password'), 500);
        } catch (verErr: any) {
          const msg = String(verErr?.message || '');
          if (msg.toLowerCase().includes('locked') || msg.toLowerCase().includes('too many')) {
            setIsResetLockedOut(true);
          } else if (recoveryVerifyMode === 'otp') {
            setResetAttempts((prev) => Math.min(3, prev + 1));
          }
          throw verErr;
        }
      } else if (view === 'reset-password') {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match. Please verify and try again.");
        }
        const evalRes = validatePasswordStrength(password);
        if (!evalRes.isStrong) {
          throw new Error(`Password must meet security requirements: ${evalRes.missingRequirements.join(', ')}.`);
        }
        if (!resetToken) throw new Error("Reset session expired. Please request a new verification code.");
        await api.auth.resetPassword(resetToken, password);
        setPassword('');
        setConfirmPassword('');
        setResetToken(null);
        setSuccessMessage("Password rotated securely and previous device sessions revoked. Please sign in.");
        setTimeout(() => setView('login'), 1500);
      } else if (view === 'two-factor' && twoFactorChallenge) {
        const cleanCode = twoFactorCode.trim().replace(/\D/g, '');
        if (cleanCode.length !== 6) {
          throw new Error('Please enter the 6-digit Two-Way Verification Code.');
        }
        const verifyRes = await api.auth.verify2FA(twoFactorChallenge.challengeId, cleanCode);
        if (verifyRes.pendingVerification) {
          setSuccessMessage(verifyRes.message || 'Clinician account verified and awaiting Hospital Admin license approval.');
          setTwoFactorChallenge(null);
          setView('login');
          return;
        }
        if (verifyRes.user) {
          const verifiedUser: any = { ...verifyRes.user, recoveryCodes: verifyRes.recoveryCodes };
          await finishVerifiedModalAuth(verifiedUser, twoFactorChallenge.flow);
        }
      }
    } catch (err: any) {
      let errorMessage = err instanceof Error ? err.message : 'Operation failed';
      
      if (errorMessage.toLowerCase().includes('database') && errorMessage.toLowerCase().includes('expired')) {
        errorMessage = "Database API service has expired or is disabled. Please verify Firestore status in Google Cloud Console.";
      } else if (errorMessage.includes('identitytoolkit') && errorMessage.includes('blocked')) {
        errorMessage = "Authentication service (Identity Toolkit) is blocked in your project configuration.";
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      const origin = event.origin;
      const currentHost = typeof window !== 'undefined' ? window.location.origin : '';
      if (origin !== currentHost && !origin.includes('localhost') && !origin.includes('127.0.0.1')) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        if (event.data?.token) {
          setInMemoryAuthToken(String(event.data.token));
        }
        const checkUser = async () => {
          try {
            const user = await api.auth.getProfile();
            onSuccess(user);
            onClose();
          } catch (err) {
            console.error("Profile sync failed:", err);
            setError("Failed to synchronize user profile after authentication.");
          } finally {
            setIsLoading(false);
          }
        };
        checkUser();
      }
    };
    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, [onSuccess, onClose]);

  const handleNativeSocialLogin = async (providerName: string) => {
    setIsLoading(true);
    setError(null);
    setSuccessMessage(`Connecting with ${providerName}...`);

    try {
      const response = await fetch(`/api/auth/${providerName}/url`);
      if (!response.ok) throw new Error(`Could not initiate ${providerName} sign in`);
      
      const { url } = await response.json();
      if (!url) {
        throw new Error(`No redirect URL returned for ${providerName}.`);
      }
      window.location.assign(url);
    } catch (err: any) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  const handleSocialLogin = async (provider: any, providerName: string) => {
    setIsLoading(true);
    setError(null);
    setSuccessMessage(`Signing in with ${providerName}...`);
    try {
      const firebaseUser = await signInWithSocial(provider);
      const idToken = await firebaseUser.getIdToken();
      setSuccessMessage("Identity cryptographically verified. Preparing session...");
      if (firebaseUser.email) {
        const user = await api.auth.socialLogin({
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
          photoURL: firebaseUser.photoURL || undefined,
          providerId: providerName,
          idToken
        });
        onSuccess(user);
        onClose();
      } else {
        throw new Error("No email returned from social provider");
      }
    } catch (err: any) {
      setSuccessMessage(null);
      const errorMessage = err?.message || `Failed to sign in with ${providerName}`;
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const isMainAuthView = view === 'login' || view === 'signup';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-md transition-opacity"
            aria-hidden="true"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-[460px] my-auto bg-white dark:bg-[#0c1322] rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-2xl shadow-slate-950/20 overflow-hidden z-10 flex flex-col max-h-[92vh]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
          >
            {/* Top Bar Header */}
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
              <div className="flex items-center gap-2.5">
                <Logo size="sm" />
                <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  Doctorian
                </span>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 sm:px-8 py-5">
              
              {/* Primary Sign In / Sign Up Segmented Switcher */}
              {isMainAuthView && (
                <div className="mb-5">
                  <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200/80 dark:border-slate-800" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={view === 'login'}
                      onClick={() => {
                        setView('login');
                        setError(null);
                        setSuccessMessage(null);
                      }}
                      className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        view === 'login'
                          ? 'bg-white dark:bg-slate-750 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <LogIn size={14} />
                      <span>{t('Sign In')}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={view === 'signup'}
                      onClick={() => {
                        setView('signup');
                        setError(null);
                        setSuccessMessage(null);
                      }}
                      className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        view === 'signup'
                          ? 'bg-white dark:bg-slate-750 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <UserPlus size={14} />
                      <span>{t('Register')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Title & Description */}
              <div className="text-center mb-5">
                <h2 id="auth-modal-title" className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {view === 'login' && t('Sign in to your account')}
                  {view === 'signup' && t('Create Account')}
                  {view === 'forgot-password' && t('Account Recovery')}
                  {view === 'verify-code' && 'Verify Identity'}
                  {view === 'reset-password' && 'Create strong new password'}
                  {view === 'authorize' && 'Security Verification'}
                  {view === 'recovery-keys' && 'Save Emergency Backup Keys'}
                  {view === 'two-factor' && 'Two-Way Verification'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                  {view === 'login' && (
                    portalType === 'doctor' ? 'Clinical diagnostics & medical staff workstation' :
                    portalType === 'admin' ? 'Restricted administrative command center' :
                    'Access your personal encrypted health records & vitals'
                  )}
                  {view === 'signup' && 'Sign up for intelligent clinical analysis & secure health vaults'}
                  {view === 'forgot-password' && 'Choose SMS OTP, Security Challenge, or Backup Recovery Key'}
                  {view === 'verify-code' && (maskedPhoneNotice ? `Recovery dispatched for ${email} (${maskedPhoneNotice})` : `Verify using OTP or Backup Key for ${email || 'your account'}`)}
                  {view === 'reset-password' && 'Choose a strong unused password — old sessions will be revoked'}
                  {view === 'authorize' && 'Passkey or biometric authorization required for this action'}
                  {view === 'recovery-keys' && 'Store these 8 single-use keys offline. They are shown only once.'}
                  {view === 'two-factor' && `Confirm sign-in from your trusted device or enter the 6-digit code sent to ${twoFactorChallenge?.email || email}.`}
                </p>
              </div>

              {/* Portal Selector (In Login and In Signup) */}
              {(view === 'login' || view === 'signup') && (
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-1.5 px-0.5">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {view === 'signup' ? 'Select Account Node Type' : 'Select Portal'}
                    </span>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                      {(view === 'signup' ? signupRole : portalType) === 'doctor' ? 'Clinician Node' : (view === 'signup' ? signupRole : portalType) === 'admin' ? 'Admin Node' : 'Patient Node'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100/90 dark:bg-slate-850 rounded-xl border border-slate-200/70 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        if (view === 'signup') setSignupRole('user');
                        else setPortalType('user');
                        setError(null);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        (view === 'signup' ? signupRole : portalType) === 'user'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <User size={13} className={(view === 'signup' ? signupRole : portalType) === 'user' ? 'text-blue-600 dark:text-blue-400' : ''} />
                      <span>Patient</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (view === 'signup') setSignupRole('doctor');
                        else setPortalType('doctor');
                        setError(null);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        (view === 'signup' ? signupRole : portalType) === 'doctor'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Stethoscope size={13} className={(view === 'signup' ? signupRole : portalType) === 'doctor' ? 'text-emerald-600 dark:text-emerald-400' : ''} />
                      <span>Clinician</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (view === 'signup') setSignupRole('admin');
                        else setPortalType('admin');
                        setError(null);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        (view === 'signup' ? signupRole : portalType) === 'admin'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <ShieldCheck size={13} className={(view === 'signup' ? signupRole : portalType) === 'admin' ? 'text-indigo-600 dark:text-indigo-400' : ''} />
                      <span>Admin</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Login Method Toggle: Password vs Passkey */}
              {view === 'login' && (
                <div className="flex items-center justify-center gap-4 mb-4 text-xs font-medium border-b border-slate-100 dark:border-slate-800/80 pb-2">
                  <button
                    type="button"
                    onClick={() => setAuthMethod('password')}
                    className={`pb-1 px-1 transition-all cursor-pointer flex items-center gap-1.5 ${
                      authMethod === 'password'
                        ? 'text-blue-600 dark:text-blue-400 font-semibold border-b-2 border-blue-600 dark:border-blue-400'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    <Lock size={13} />
                    <span>Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMethod('biometric')}
                    className={`pb-1 px-1 transition-all cursor-pointer flex items-center gap-1.5 ${
                      authMethod === 'biometric'
                        ? 'text-blue-600 dark:text-blue-400 font-semibold border-b-2 border-blue-600 dark:border-blue-400'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    <Fingerprint size={13} />
                    <span>Passkey / Biometric</span>
                  </button>
                </div>
              )}

              {/* Status Notifications */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2"
                  role="alert"
                >
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span className="leading-snug">{error}</span>
                </motion.div>
              )}

              {successMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2"
                  role="status"
                >
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="leading-snug font-medium">{successMessage}</span>
                </motion.div>
              )}

              {/* AUTHORIZE VIEW (High privilege action) */}
              {view === 'authorize' && (
                <div className="space-y-4 text-center py-2">
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-left">
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
                      Target Operation
                    </span>
                    <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {actionToAuthorize === 'ADMIN_ACCESS' ? 'Administrative Command Matrix Access' : 
                       actionToAuthorize === 'SOS_TRIGGER' ? 'Clinical SOS Emergency Trigger' : 
                       'Privileged Action Authorization'}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-1 truncate">
                      Authorized Account: {email || JSON.parse(localStorage.getItem("medical_user") || '{"email":"authorized-user"}').email}
                    </p>
                  </div>

                  <div className="py-4 flex flex-col items-center justify-center">
                    <div className={`w-20 h-20 rounded-full flex items-center justify-center border-2 transition-all ${
                      biometricSuccess
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-500'
                        : isBiometricLoading
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-500 animate-pulse'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-250 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      <Fingerprint size={38} className={isBiometricLoading ? "animate-pulse" : ""} />
                    </div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-3">
                      {isBiometricLoading ? 'Authenticating with hardware enclave...' :
                       biometricSuccess ? 'Authorization Approved' :
                       'Touch fingerprint sensor or scan face'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleBiometricAuth}
                    disabled={isBiometricLoading || biometricSuccess}
                    className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isBiometricLoading ? <DoctorianLoader size={16} className="text-white" /> : <ShieldCheck size={16} />}
                    <span>{biometricSuccess ? 'Verified' : 'Verify Hardware Signature'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* BIOMETRIC MODE (in Sign In) */}
              {view === 'login' && authMethod === 'biometric' && (
                <div className="space-y-4 py-2">
                  <div className="space-y-1.5 text-left">
                    <label htmlFor="auth-email-bio" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Account Email
                    </label>
                    <div className="relative">
                      <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="auth-email-bio"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                      />
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col items-center text-center">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center border transition-all mb-2.5 ${
                      biometricSuccess
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-500'
                        : isBiometricLoading
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-500 animate-pulse'
                        : 'bg-white dark:bg-slate-800 border-slate-250 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-xs'
                    }`}>
                      <Fingerprint size={30} />
                    </div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      FIDO2 & WebAuthn Passkey
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-xs">
                      Instant, passwordless sign-in with your device's TouchID, FaceID, or Windows Hello.
                    </p>
                  </div>

                  {/* Terms & Conditions */}
                  <div className="flex items-start gap-2.5 pt-1 text-left">
                    <input 
                      type="checkbox" 
                      id="terms-agree-bio"
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <label htmlFor="terms-agree-bio" className="text-xs text-slate-600 dark:text-slate-400 leading-snug cursor-pointer select-none">
                      I agree to the{' '}
                      <button 
                        type="button" 
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowTermsOverlay('terms');
                        }} 
                        className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                      >
                        Terms of Service
                      </button>
                      {' '}and{' '}
                      <button 
                        type="button" 
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowTermsOverlay('privacy');
                        }} 
                        className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                      >
                        Privacy Policy
                      </button>
                      .
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleBiometricAuth}
                    disabled={isBiometricLoading || biometricSuccess || !agreedToTerms}
                    className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
                  >
                    {isBiometricLoading ? (
                      <DoctorianLoader size={16} className="text-white" />
                    ) : (
                      <Fingerprint size={16} />
                    )}
                    <span>{biometricSuccess ? 'Identity Verified' : 'Sign in with Passkey / Biometrics'}</span>
                  </button>
                </div>
              )}

              {/* STANDARD FORM (Password Login, Signup, Reset flows) */}
              {(view === 'signup' || (view === 'login' && authMethod === 'password') || view === 'forgot-password' || view === 'verify-code' || view === 'reset-password') && (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  
                  {/* Full Name (Sign Up only) */}
                  {view === 'signup' && (
                    <div className="space-y-1.5 text-left">
                      <label htmlFor="auth-name" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Full Name
                      </label>
                      <div className="relative">
                        <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          id="auth-name"
                          type="text"
                          required
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Dr. Alex Morgan"
                          className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Email / Recovery Identifier Input */}
                  {(view === 'login' || view === 'signup' || view === 'forgot-password') && (
                    <div className="space-y-1.5 text-left">
                      <label htmlFor="auth-email" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {view === 'forgot-password' ? 'Registered Email, Backup Gmail, or Phone' : 'Email Address'}
                      </label>
                      <div className="relative">
                        <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          id="auth-email"
                          type={view === 'forgot-password' ? 'text' : 'email'}
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={view === 'forgot-password' ? 'you@example.com or +256 700 000000' : 'you@example.com'}
                          className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Phone & Clinician Details (Sign Up Only) */}
                  {view === 'signup' && (
                    <>
                      <div className="space-y-1.5 text-left">
                        <label htmlFor="auth-phone" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Emergency Contact / Mobile Phone
                        </label>
                        <div className="relative">
                          <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          <input
                            id="auth-phone"
                            type="tel"
                            required
                            value={signupPhone}
                            onChange={(e) => setSignupPhone(e.target.value)}
                            placeholder="+256 700 123 456"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                          />
                        </div>
                      </div>

                      {signupRole === 'doctor' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              Clinical Specialization
                            </label>
                            <select
                              value={signupSpecialty}
                              onChange={(e) => setSignupSpecialty(e.target.value)}
                              className="w-full p-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:border-blue-600"
                            >
                              <option value="Cardiology">Cardiology</option>
                              <option value="Neurology & Neurosurgery">Neurology & Neurosurgery</option>
                              <option value="Emergency & Trauma">Emergency & Trauma</option>
                              <option value="Internal Medicine">Internal Medicine</option>
                              <option value="Pediatrics">Pediatrics</option>
                              <option value="Obstetrics & Gynecology">Obstetrics & Gynecology</option>
                              <option value="General Practice">General Practice</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              Medical License / Reg No.
                            </label>
                            <input
                              type="text"
                              value={signupLicense}
                              onChange={(e) => setSignupLicense(e.target.value)}
                              placeholder="UG-MD-2026"
                              className="w-full p-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:border-blue-600"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* RECOVERY CHANNEL SELECTOR (Forgot Password view) */}
                  {view === 'forgot-password' && (
                    <div className="space-y-2 text-left">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                        Recovery Verification Channel
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRecoveryChannel('email')}
                          className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                            recoveryChannel === 'email'
                              ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-700 dark:text-cyan-300'
                              : 'bg-slate-50 dark:bg-slate-850 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <Mail size={14} />
                          <span>Gmail Link &amp; Code</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecoveryChannel('sms')}
                          className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                            recoveryChannel === 'sms'
                              ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-700 dark:text-cyan-300'
                              : 'bg-slate-50 dark:bg-slate-850 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <MessageSquare size={14} />
                          <span>Registered SMS</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={isSendingMagicLink || !email.trim()}
                        onClick={async () => {
                          setIsSendingMagicLink(true);
                          setError(null);
                          try {
                            const res = await api.auth.sendMagicLink(email.trim(), 'recovery');
                            setForgotPreviewVerifyLink(res.previewVerifyLink || null);
                            setSuccessMessage(res.message || 'One-click Gmail sign-in link sent.');
                          } catch (err: any) {
                            setError(err?.message || 'Failed to send Gmail sign-in link.');
                          } finally {
                            setIsSendingMagicLink(false);
                          }
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Mail size={13} />
                        <span>{isSendingMagicLink ? 'Sending Gmail link...' : 'Send One-Click Gmail Sign-In Link'}</span>
                      </button>
                      {forgotPreviewVerifyLink && (
                        <a
                          href={forgotPreviewVerifyLink}
                          className="w-full py-2 px-3 rounded-xl bg-blue-50 dark:bg-cyan-950/40 border border-blue-300 dark:border-cyan-700/50 text-blue-700 dark:text-cyan-300 text-[11px] font-semibold flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 size={13} />
                          <span>Open Preview Gmail Link (Auto-Login)</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setRecoveryVerifyMode('backup_code');
                          setError(null);
                          setView('verify-code');
                        }}
                        className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                      >
                        Already have a single-use Emergency Backup Key (XXXX-XXXX)? Verify directly →
                      </button>
                    </div>
                  )}

                  {/* 2FA VERIFY CODE / BACKUP KEY FORM */}
                  {view === 'verify-code' && (
                    <div className="space-y-3.5 text-left">
                      <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200/80 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setRecoveryVerifyMode('otp');
                            setError(null);
                          }}
                          className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                            recoveryVerifyMode === 'otp'
                              ? 'bg-white dark:bg-slate-750 text-blue-600 dark:text-cyan-300 shadow-xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          6-Digit OTP
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRecoveryVerifyMode('backup_code');
                            setError(null);
                          }}
                          className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                            recoveryVerifyMode === 'backup_code'
                              ? 'bg-white dark:bg-slate-750 text-blue-600 dark:text-cyan-300 shadow-xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Backup Recovery Key
                        </button>
                      </div>

                      <div className="p-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl text-xs space-y-1">
                        <div className="flex items-center justify-between text-blue-700 dark:text-blue-300 font-semibold">
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck size={14} />
                            <span>Strong Identity Recovery</span>
                          </span>
                          {backupKeysAvailable && (
                            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">Backup keys active</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          Target account: <strong className="text-slate-800 dark:text-slate-200">{email}</strong>
                          {maskedPhoneNotice ? ` · SMS: ${maskedPhoneNotice}` : ''}
                        </p>
                        {resetAttempts > 0 && recoveryVerifyMode === 'otp' && (
                          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            Failed attempts: {resetAttempts}/3
                          </p>
                        )}
                      </div>

                      {recoveryVerifyMode === 'otp' && forgotPreviewCode && (
                        <div className="px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between">
                          <span>Development OTP Preview:</span>
                          <span className="font-mono font-bold tracking-widest">{forgotPreviewCode}</span>
                        </div>
                      )}

                      {recoveryVerifyMode === 'otp' ? (
                        <div className="space-y-1.5">
                          <label htmlFor="auth-reset-code" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            6-Digit Verification Code (OTP)
                          </label>
                          <div className="relative">
                            <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            <input
                              id="auth-reset-code"
                              type="text"
                              required
                              disabled={isResetLockedOut}
                              value={resetCode}
                              onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              placeholder="000000"
                              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-base font-mono tracking-[0.3em] text-center text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <label htmlFor="auth-backup-key" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            Single-Use Emergency Backup Key (XXXX-XXXX)
                          </label>
                          <div className="relative">
                            <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            <input
                              id="auth-backup-key"
                              type="text"
                              required
                              value={backupKeyInput}
                              onChange={(e) => setBackupKeyInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))}
                              placeholder="4821-9304"
                              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-base font-mono tracking-widest text-center text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!email.trim()) return;
                            setIsLoading(true);
                            setError(null);
                            try {
                              const r = await api.auth.escalateAdminRecovery(email.trim(), 'Lost OTP / Secondary factor escalation');
                              setSuccessMessage(r.message || 'Recovery escalation ticket sent to facility administrator.');
                            } catch (e: any) {
                              setError(e?.message || 'Could not submit admin escalation.');
                            } finally {
                              setIsLoading(false);
                            }
                          }}
                          className="text-amber-600 dark:text-amber-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldAlert size={13} />
                          <span>Escalate to Facility Admin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setView('forgot-password');
                          }}
                          className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                        >
                          Re-send Challenge
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Password Input */}
                  {(view === 'signup' || (view === 'login' && authMethod === 'password') || view === 'reset-password') && (
                    <div className="space-y-1.5 text-left">
                      <div className="flex items-center justify-between">
                        <label htmlFor="auth-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {view === 'reset-password' ? 'New Password' : 'Password'}
                        </label>
                        {view === 'login' && (
                          <button
                            type="button"
                            onClick={() => {
                              setView('forgot-password');
                              setError(null);
                            }}
                            className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          id="auth-password"
                          type={showPassword ? "text" : "password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      {(view === 'signup' || view === 'reset-password') && (
                        <div className="pt-1">
                          <PasswordStrengthIndicator
                            password={password}
                            email={email}
                            fullName={displayName}
                            onGenerateStrong={() => {
                              const generated = generateStrongPassword(14);
                              setPassword(generated);
                              setConfirmPassword(generated);
                              setShowPassword(true);
                              setSuccessMessage('Strong password generated — please save it securely before continuing.');
                            }}
                          />
                        </div>
                      )}
                      {view === 'signup' && (
                        <div className="space-y-1 pt-2 text-left">
                          <label htmlFor="auth-security-pin" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            6-Digit Confirmation Security PIN
                          </label>
                          <div className="relative">
                            <KeyRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            <input
                              id="auth-security-pin"
                              type="password"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              value={signupPin}
                              onChange={(e) => setSignupPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              placeholder="Choose a non-sequential 6-digit PIN"
                              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 font-mono tracking-widest focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                            />
                          </div>
                          {signupPin.length === 6 && isWeakSecurityPin(signupPin) && (
                            <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              Avoid sequential or repeated digits like 123456 or 111111.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Confirm Password (Sign Up & Reset Password views) */}
                  {(view === 'signup' || view === 'reset-password') && (
                    <div className="space-y-1.5 text-left">
                      <label htmlFor="auth-confirm-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {view === 'reset-password' ? 'Confirm New Password' : 'Confirm Password'}
                      </label>
                      <div className="relative">
                        <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          id="auth-confirm-password"
                          type={showConfirmPassword ? "text" : "password"}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-750 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                          aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                        >
                          {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Anti-Bot Human Shield (Offline + Multi-Format on Sign Up view) */}
                  {view === 'signup' && (
                    <>
                      <input
                        type="text"
                        name="website_url_check"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                        aria-hidden="true"
                        className="sr-only absolute -left-[9999px] w-px h-px opacity-0"
                      />
                      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 space-y-2.5 text-left">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1.5">
                            <ShieldCheck size={14} className={humanVerifiedLocally ? 'text-emerald-500' : 'text-blue-500'} />
                            <span>Human Verification</span>
                            <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold ${
                              regChallenge?.mode === 'offline_local'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}>
                              {regChallenge?.mode === 'offline_local' ? 'Offline Ready' : 'Live + Offline Ready'}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => void loadRegistrationChallenge(humanFormat)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                          >
                            <RefreshCw size={10} />
                            <span>New Format</span>
                          </button>
                        </div>

                        {/* Human Verification Format Switcher */}
                        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                          {(
                            [
                              { id: 'math', label: 'Math' },
                              { id: 'visual_code', label: 'Code SVG' },
                              { id: 'icon_tap', label: 'Icon Tap' },
                              { id: 'slider', label: 'Slider' }
                            ] as const
                          ).map((fmt) => (
                            <button
                              key={fmt.id}
                              type="button"
                              onClick={() => {
                                setHumanFormat(fmt.id);
                                void loadRegistrationChallenge(fmt.id);
                              }}
                              className={`py-1 px-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer truncate ${
                                humanFormat === fmt.id
                                  ? 'bg-blue-600 text-white shadow-2xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {fmt.label}
                            </button>
                          ))}
                        </div>

                        {/* Format 1: Math Arithmetic */}
                        {regChallenge?.format === 'math' && (
                          <div className="flex items-center gap-2">
                            <span className="px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white shrink-0">
                              {regChallenge.puzzleQuestion}
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              required
                              value={puzzleAnswer}
                              onChange={(e) => setPuzzleAnswer(e.target.value)}
                              placeholder="Enter answer"
                              className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white outline-none focus:border-blue-600 font-mono"
                            />
                          </div>
                        )}

                        {/* Format 2: Visual Security Code SVG (works 100% offline) */}
                        {regChallenge?.format === 'visual_code' && (
                          <div className="space-y-2">
                            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                              {regChallenge.puzzleQuestion}
                            </p>
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              {regChallenge.visualSvgDataUrl && (
                                <img
                                  src={regChallenge.visualSvgDataUrl}
                                  alt="Offline Human Security Code"
                                  className="h-[46px] w-[170px] rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-slate-50 shrink-0"
                                />
                              )}
                              <input
                                type="text"
                                required
                                maxLength={6}
                                value={puzzleAnswer}
                                onChange={(e) => setPuzzleAnswer(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                                placeholder="Type 5 characters"
                                className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white outline-none focus:border-blue-600 font-mono uppercase tracking-widest"
                              />
                            </div>
                          </div>
                        )}

                        {/* Format 3: Clinical Icon Tap (mobile/touch friendly) */}
                        {regChallenge?.format === 'icon_tap' && (
                          <div className="space-y-2">
                            <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              {regChallenge.puzzleQuestion}
                            </p>
                            <div className="grid grid-cols-4 gap-1.5">
                              {(regChallenge.iconOptions || []).map((opt) => {
                                const selected = puzzleAnswer.toUpperCase() === opt.id.toUpperCase();
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setPuzzleAnswer(opt.id.toUpperCase())}
                                    className={`p-2 rounded-xl border text-center flex flex-col items-center gap-1 transition-all cursor-pointer ${
                                      selected
                                        ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400'
                                    }`}
                                  >
                                    {opt.id === 'heart' && <Sparkles size={15} />}
                                    {opt.id === 'stethoscope' && <Stethoscope size={15} />}
                                    {opt.id === 'pill' && <KeyRound size={15} />}
                                    {opt.id === 'shield' && <Shield size={15} />}
                                    <span className="text-[9px] font-bold truncate w-full">{opt.label.split(' ')[0]}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Format 4: Human Slider Verification */}
                        {regChallenge?.format === 'slider' && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-600 dark:text-slate-300">
                                {regChallenge.puzzleQuestion}
                              </span>
                              <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                                {sliderValue}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={sliderValue}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setSliderValue(val);
                                setPuzzleAnswer(val >= 96 ? 'SLIDER_VERIFIED_100' : '');
                              }}
                              className="w-full accent-emerald-600 cursor-pointer"
                            />
                          </div>
                        )}

                        {!regChallenge && (
                          <div className="text-xs text-slate-500 py-1">Initializing offline-ready human check...</div>
                        )}

                        {humanVerifiedLocally && (
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 pt-0.5">
                            <CheckCircle2 size={12} />
                            <span>Human presence verified ({humanFormat.replace('_', ' ')})</span>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Terms Checkbox for Login and Signup */}
                  {(view === 'login' || view === 'signup') && (
                    <div className="flex items-start gap-2.5 pt-1 text-left">
                      <input 
                        type="checkbox" 
                        id="terms-agree"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <label htmlFor="terms-agree" className="text-xs text-slate-600 dark:text-slate-400 leading-snug cursor-pointer select-none">
                        I agree to the{' '}
                        <button 
                          type="button" 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShowTermsOverlay('terms');
                          }} 
                          className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                        >
                          Terms of Service
                        </button>
                        {' '}and{' '}
                        <button 
                          type="button" 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShowTermsOverlay('privacy');
                          }} 
                          className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                        >
                          Privacy Policy
                        </button>
                        .
                      </label>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading || ((view === 'login' || view === 'signup') && !agreedToTerms)}
                    className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs tracking-wide transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] mt-2"
                  >
                    {isLoading ? (
                      <DoctorianLoader size={16} className="text-white" />
                    ) : view === 'login' ? (
                      <>
                        <LogIn size={15} />
                        <span>Sign In</span>
                      </>
                    ) : view === 'signup' ? (
                      <>
                        <UserPlus size={15} />
                        <span>Create Account</span>
                      </>
                    ) : view === 'forgot-password' ? (
                      <>
                        <Mail size={15} />
                        <span>Send Verification Code</span>
                      </>
                    ) : view === 'verify-code' ? (
                      <>
                        <ShieldCheck size={15} />
                        <span>Verify & Continue</span>
                      </>
                    ) : (
                      <>
                        <Lock size={15} />
                        <span>Update Password</span>
                      </>
                    )}
                  </button>

                  {/* Social Logins (Google, GitHub, Facebook) */}
                  {isMainAuthView && (
                    <div className="pt-3">
                      <div className="relative flex items-center justify-center my-3">
                        <div className="absolute inset-0 flex items-center">
                          <div className="w-full border-t border-slate-200/80 dark:border-slate-800"></div>
                        </div>
                        <span className="relative px-3 bg-white dark:bg-[#0c1322] text-[11px] text-slate-400 font-medium">
                          or continue with
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {/* Google Button */}
                        <button
                          type="button"
                          disabled={isLoading || (view === 'signup' && !agreedToTerms)}
                          onClick={() => handleNativeSocialLogin('google')}
                          className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                          title="Sign in with Google"
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                          </svg>
                          <span>Google</span>
                        </button>

                        {/* GitHub Button */}
                        <button
                          type="button"
                          disabled={isLoading || (view === 'signup' && !agreedToTerms)}
                          onClick={() => handleNativeSocialLogin('github')}
                          className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                          title="Sign in with GitHub"
                        >
                          <svg className="w-4 h-4 fill-current shrink-0 text-slate-800 dark:text-slate-200" viewBox="0 0 24 24">
                            <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
                          </svg>
                          <span>GitHub</span>
                        </button>

                        {/* Facebook Button */}
                        <button
                          type="button"
                          disabled={isLoading || (view === 'signup' && !agreedToTerms)}
                          onClick={() => handleNativeSocialLogin('facebook')}
                          className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                          title="Sign in with Facebook"
                        >
                          <svg className="w-4 h-4 fill-[#1877F2] shrink-0" viewBox="0 0 24 24">
                            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                          </svg>
                          <span>Facebook</span>
                        </button>
                      </div>
                    </div>
                  )}

                </form>
              )}

              {/* TWO-WAY VERIFICATION STEP */}
              {view === 'two-factor' && twoFactorChallenge && (
                <form onSubmit={handleSubmit} className="space-y-4 text-left">
                  <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/60 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                    <p className="font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                      <ShieldCheck size={15} />
                      <span>Cross-Device Security Check</span>
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      {twoFactorChallenge.activeTrustedDevicesCount && twoFactorChallenge.activeTrustedDevicesCount > 0
                        ? `Alert sent to ${twoFactorChallenge.activeTrustedDevicesCount} active device(s). Approve on your other device to sign in automatically, or type the 6-digit code.`
                        : `Enter the 6-digit verification code sent to ${twoFactorChallenge.email}.`}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="modal-2fa-code" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      6-Digit Verification Code
                    </label>
                    <input
                      id="modal-2fa-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      autoFocus
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full py-3 px-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-250 dark:border-slate-700 text-center text-2xl font-mono font-bold tracking-[0.35em] text-slate-900 dark:text-white outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  {twoFactorChallenge.previewCode && (
                    <button
                      type="button"
                      onClick={() => setTwoFactorCode(twoFactorChallenge.previewCode!)}
                      className="w-full py-2 px-3 rounded-xl border border-blue-200 dark:border-blue-800 text-xs font-mono text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                    >
                      Quick-Fill Code: {twoFactorChallenge.previewCode}
                    </button>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTwoFactorChallenge(null);
                        setView('login');
                        setError(null);
                      }}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={isLoading || twoFactorCode.trim().length !== 6}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? <DoctorianLoader size={15} className="text-white" /> : <ShieldCheck size={15} />}
                      <span>Verify & Continue</span>
                    </button>
                  </div>
                </form>
              )}

              {/* ONE-TIME SIGNUP EMERGENCY BACKUP RECOVERY KEYS DISPLAY */}
              {view === 'recovery-keys' && issuedRecoveryCodes && (
                <div className="space-y-4 text-left">
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                    <strong>Important:</strong> Each key works <strong>once</strong> to recover your account if you lose access to your device or phone. Doctorian hashes these keys and cannot show them again.
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs font-bold text-slate-800 dark:text-cyan-300">
                    {issuedRecoveryCodes.map((code, idx) => (
                      <div key={code} className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[10px] text-slate-400">{idx + 1}.</span>
                        <span>{code}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(issuedRecoveryCodes.join('\n')).catch(() => {});
                        setCopiedBackupKeys(true);
                      }}
                      className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedBackupKeys ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      <span>{copiedBackupKeys ? 'Copied Keys' : 'Copy Keys'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([
                          `Doctorian Medical AI — Emergency Backup Recovery Keys\nAccount: ${email}\nGenerated: ${new Date().toISOString()}\n\n${issuedRecoveryCodes.join('\n')}\n`
                        ], { type: 'text/plain' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `doctorian-backup-keys.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={14} />
                      <span>Download .TXT</span>
                    </button>
                  </div>

                  <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={savedBackupKeysAck}
                      onChange={(e) => setSavedBackupKeysAck(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                    />
                    <span>I have securely stored these 8 emergency backup keys offline.</span>
                  </label>

                  <button
                    type="button"
                    disabled={!savedBackupKeysAck}
                    onClick={() => {
                      if (pendingSignedUpUser) {
                        onSuccess(pendingSignedUpUser, true);
                      }
                      onClose();
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    Continue to Doctorian Workstation
                  </button>
                </div>
              )}

              {/* Bottom Footer View Switcher */}
              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-center text-xs text-slate-500 dark:text-slate-400">
                {view === 'forgot-password' || view === 'verify-code' || view === 'reset-password' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setView('login');
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Back to Sign In</span>
                  </button>
                ) : isMainAuthView ? (
                  <p>
                    {view === 'login' ? "Don't have an account yet?" : "Already have an account?"}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setView(view === 'login' ? 'signup' : 'login');
                        setError(null);
                      }}
                      className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer ml-1"
                    >
                      {view === 'login' ? 'Create one now' : 'Sign in'}
                    </button>
                  </p>
                ) : null}
              </div>

            </div>

            {/* Terms & Privacy Policy Overlay Drawer */}
            <AnimatePresence>
              {showTermsOverlay && (
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 30 }}
                  className="absolute inset-0 z-50 bg-white dark:bg-slate-900 flex flex-col"
                >
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md z-10">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {showTermsOverlay === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
                    </h3>
                    <button 
                      onClick={() => setShowTermsOverlay(null)}
                      className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-slate-600 dark:text-slate-300 custom-scrollbar leading-relaxed">
                    {showTermsOverlay === 'terms' ? (
                      <>
                        <section className="space-y-1">
                          <h4 className="font-semibold text-slate-900 dark:text-white">1. Service Scope</h4>
                          <p>
                            Doctorian provides intelligent clinical informatics, secure electronic health record management, and telemetry tools. Heuristic AI insights are intended as decision support tools and do not substitute for in-person medical evaluation.
                          </p>
                        </section>
                        <section className="space-y-1">
                          <h4 className="font-semibold text-slate-900 dark:text-white">2. Medical Emergency Notice</h4>
                          <p className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl text-rose-700 dark:text-rose-300 font-medium">
                            If you are experiencing an acute medical emergency, chest pain, difficulty breathing, or severe injury, please contact local emergency medical services (911/112) immediately.
                          </p>
                        </section>
                        <section className="space-y-1">
                          <h4 className="font-semibold text-slate-900 dark:text-white">3. Account Security & Biometrics</h4>
                          <p>
                            You are responsible for securing your access credentials and local biometric authentication devices. Doctorian employs cryptographic salting and AES-256 vault encryption for all clinical data.
                          </p>
                        </section>
                      </>
                    ) : (
                      <>
                        <section className="space-y-1">
                          <h4 className="font-semibold text-slate-900 dark:text-white">1. Patient Data Sovereignty</h4>
                          <p>
                            You retain absolute ownership of all diagnostic records, scan imagery, and personal health metrics stored in your Doctorian Storage Vault.
                          </p>
                        </section>
                        <section className="space-y-1">
                          <h4 className="font-semibold text-slate-900 dark:text-white">2. Zero-Knowledge Encryption</h4>
                          <p>
                            All patient vitals and sensitive medical histories are encrypted at rest using AES-256 and transmitted exclusively across TLS 1.3 authenticated channels.
                          </p>
                        </section>
                        <section className="space-y-1">
                          <h4 className="font-semibold text-slate-900 dark:text-white">3. Right to Erasure</h4>
                          <p>
                            You may permanently purge your health vault, chat sessions, and profile records at any time directly through the Storage Vault settings.
                          </p>
                        </section>
                      </>
                    )}
                  </div>
                  <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                    <button 
                      onClick={() => setShowTermsOverlay(null)}
                      className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-xs transition-colors shadow-sm cursor-pointer"
                    >
                      I Understand & Accept
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
