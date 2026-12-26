import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Lock,
  LogIn,
  User,
  UserPlus,
  Phone,
  ArrowRight,
  Eye,
  EyeOff,
  Brain,
  ShieldCheck,
  Activity,
  Heart,
  Sliders,
  Fingerprint,
  Sparkles,
  Stethoscope,
  Shield,
  CheckCircle2,
  AlertCircle,
  X,
  KeyRound,
  ArrowLeft,
  UserCheck,
  Globe,
  ChevronDown,
  Copy,
  Download,
  MessageSquare,
  ShieldAlert,
  Check
} from 'lucide-react';
import { startAuthentication } from '@simplewebauthn/browser';
import { api, User as UserType } from '../api';
import { watch2FAChallengeOnSocket } from '../utils/neuralClient';
import { signInWithSocial, googleProvider } from '../firebase';
import { notifyLoginInGmail } from '../services/gmailNotification';
import { AppOperationsSettingsModal } from './AppOperationsSettingsModal';
import { DoctorianLoader } from './DoctorianLoader';
import { getOperationsConfig, AppOperationsConfig, OPERATIONS_CONFIG_EVENT } from '../utils/appOperationsConfig';
import { trustDevice } from '../utils/deviceRecognition';
import { SUPPORTED_LANGUAGES, useAppLanguage } from '../utils/translations';
import {
  solveRegistrationPow,
  validatePasswordStrength,
  isDisposableEmail,
  isValidClinicianLicense,
  isWeakSecurityPin,
  generateStrongPassword
} from '../utils/security';
import { PasswordStrengthIndicator } from './PasswordStrengthIndicator';
import { getRememberedAccounts, type RememberedAccount } from '../utils/offlineVault';

interface ModernAuthPageProps {
  onSuccess: (user: UserType, isSignUp?: boolean) => void;
  onContinueAsGuest?: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  initialMode?: 'login' | 'signup' | 'none';
}

type ClinicalRole = 'user' | 'doctor' | 'admin';

export const ModernAuthPage: React.FC<ModernAuthPageProps> = ({
  onSuccess,
  onContinueAsGuest,
  isDarkMode,
  onToggleTheme,
  initialMode = 'login'
}) => {
  // Direct clinical workstation mode: 'signin', 'signup', 'two_way_verification', or 'none'
  const [activeCard, setActiveCard] = useState<'signin' | 'signup' | 'two_way_verification' | 'none'>(
    initialMode === 'signup' ? 'signup' : 'signin'
  );

  // Clinical access role
  const [portalRole, setPortalRole] = useState<ClinicalRole>('user');

  // Sign In inputs
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Strict 100% Security Restriction Inputs
  const [medicalLicenseId, setMedicalLicenseId] = useState('');
  const [clinicalPin, setClinicalPin] = useState('');
  const [adminMasterKey, setAdminMasterKey] = useState('');

  // Sign Up inputs
  const [signupFullName, setSignupFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupAddress, setSignupAddress] = useState('');
  const [signupMentorName, setSignupMentorName] = useState('');
  const [signupMentorPhone, setSignupMentorPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showSignupConfirmPassword, setShowSignupConfirmPassword] = useState(false);

  // Role-specific Registration Formats & Confirmation Security PINs
  const [patientSecurityPin, setPatientSecurityPin] = useState('');
  const [showPatientSecurityPin, setShowPatientSecurityPin] = useState(false);
  const [doctorSpecialty, setDoctorSpecialty] = useState('General Medicine');
  const [doctorFacility, setDoctorFacility] = useState('Mulago National Referral Hospital');
  const [doctorClinicalPin, setDoctorClinicalPin] = useState('');
  const [showDoctorClinicalPin, setShowDoctorClinicalPin] = useState(false);
  const [adminSignupMasterKey, setAdminSignupMasterKey] = useState('');
  const [showAdminSignupMasterKey, setShowAdminSignupMasterKey] = useState(false);
  const [adminSignupPin, setAdminSignupPin] = useState('');
  const [showAdminSignupPin, setShowAdminSignupPin] = useState(false);
  const [showOptionalPatientFields, setShowOptionalPatientFields] = useState(false);

  // Two-Way Verification (Email & Cross-Device 2FA) State
  const [twoWayChallenge, setTwoWayChallenge] = useState<{
    challengeId: string;
    email: string;
    role: string;
    displayName?: string;
    previewCode?: string;
    previewVerifyLink?: string;
    activeTrustedDevicesCount?: number;
    message?: string;
    flow: 'login' | 'signup';
  } | null>(null);
  const [twoWayCodeInput, setTwoWayCodeInput] = useState('');
  const [isVerifying2FA, setIsVerifying2FA] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Live Cross-Device Approval / Denial Listener while waiting on Two-Way Verification
  useEffect(() => {
    if (activeCard !== 'two_way_verification' || !twoWayChallenge?.challengeId) return;
    watch2FAChallengeOnSocket(twoWayChallenge.challengeId);
    let cancelled = false;

    const finalizeRemoteApproval = async (user: UserType) => {
      if (cancelled) return;
      if (rememberMe) {
        trustDevice(true);
      }
      notifyLoginInGmail(user).catch(() => {});
      setSuccessMessage(`Approved from your trusted device! Welcome, ${user.displayName || user.email}!`);
      await new Promise((r) => setTimeout(r, 450));
      if (cancelled) return;
      setActiveCard('none');
      setTwoWayChallenge(null);
      onSuccess(user, twoWayChallenge.flow === 'signup');
    };

    const checkStatus = async () => {
      if (cancelled) return;
      try {
        const res = await api.auth.get2FAStatus(twoWayChallenge.challengeId);
        if (cancelled) return;
        if (res.status === 'denied') {
          setError(res.message || 'Sign-in attempt was denied and blocked from your trusted device.');
          setTwoWayChallenge(null);
          setActiveCard('signin');
        } else if (res.pendingVerification) {
          setSuccessMessage(res.message || 'Clinician account verified and awaiting Hospital Admin approval.');
          setTwoWayChallenge(null);
          setActiveCard('signin');
        } else if (res.user && (res.status === 'approved' || res.status === 'verified')) {
          await finalizeRemoteApproval(res.user);
        }
      } catch {
        // retry cleanly
      }
    };

    const onResolved = (ev: Event) => {
      const detail = (ev as CustomEvent<{ challengeId?: string; status?: string }>).detail;
      if (detail?.challengeId !== twoWayChallenge.challengeId) return;
      if (detail.status === 'denied') {
        setError('Sign-in attempt was denied and blocked from your trusted device.');
        setTwoWayChallenge(null);
        setActiveCard('signin');
      } else {
        void checkStatus();
      }
    };

    window.addEventListener('doctorian-2fa-resolved', onResolved);
    const poll = window.setInterval(() => void checkStatus(), 2500);
    return () => {
      cancelled = true;
      window.removeEventListener('doctorian-2fa-resolved', onResolved);
      window.clearInterval(poll);
    };
  }, [activeCard, twoWayChallenge, rememberMe, onSuccess]);

  // Feedback states
  const [isLoading, setIsLoading] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Forgot Password & Reset Modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [resetCode, setResetCode] = useState('');
  const [recoveryChannel, setRecoveryChannel] = useState<'sms' | 'email'>('email');
  const [recoveryVerifyMode, setRecoveryVerifyMode] = useState<'otp' | 'backup_code'>('otp');
  const [backupKeyInput, setBackupKeyInput] = useState('');
  const [maskedPhoneNotice, setMaskedPhoneNotice] = useState<string | null>(null);
  const [recoveryModalError, setRecoveryModalError] = useState<string | null>(null);
  const [recoveryModalSuccess, setRecoveryModalSuccess] = useState<string | null>(null);
  const [forgotPreviewCode, setForgotPreviewCode] = useState<string | null>(null);
  const [forgotPreviewVerifyLink, setForgotPreviewVerifyLink] = useState<string | null>(null);
  const [isSendingMagicLink, setIsSendingMagicLink] = useState(false);
  const [recoveryLockedOut, setRecoveryLockedOut] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [resetToken, setResetToken] = useState<string | null>(null);

  // Privileged First-Run Security Passkey Status & Claim UI
  const [privilegedStatus, setPrivilegedStatus] = useState<{ adminConfigured: boolean; doctorConfigured: boolean }>({
    adminConfigured: true,
    doctorConfigured: true
  });
  const [claimPasskeyInput, setClaimPasskeyInput] = useState('');
  const [isClaimingPasskey, setIsClaimingPasskey] = useState(false);

  // One-time Signup Emergency Backup Keys Modal
  const [signupRecoveryCodes, setSignupRecoveryCodes] = useState<string[] | null>(null);
  const [pendingSignedUpUser, setPendingSignedUpUser] = useState<UserType | null>(null);
  const [ackRecoverySaved, setAckRecoverySaved] = useState(false);
  const [copiedSignupCodes, setCopiedSignupCodes] = useState(false);

  // Operations settings modal state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [opsConfig, setOpsConfig] = useState<AppOperationsConfig>(() => getOperationsConfig());
  const [authLang, setAuthLang, t] = useAppLanguage();

  // Anti-Fake-Registration & Anti-Bot Challenge State
  const [regChallenge, setRegChallenge] = useState<{
    challengeId: string;
    salt: string;
    difficulty: number;
    puzzleQuestion: string;
  } | null>(null);
  const [puzzleAnswer, setPuzzleAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [signupLicenseId, setSignupLicenseId] = useState('');

  const loadRegistrationChallenge = async () => {
    try {
      const ch = await api.auth.getRegisterChallenge();
      setRegChallenge(ch);
      setPuzzleAnswer('');
    } catch {
      setRegChallenge(null);
    }
  };

  useEffect(() => {
    if (activeCard === 'signup') {
      loadRegistrationChallenge();
    }
  }, [activeCard]);

  useEffect(() => {
    api.auth.getPrivilegedStatus().then(setPrivilegedStatus).catch(() => {});
  }, []);

  // Listen to operations config events
  useEffect(() => {
    const handleOpsUpdate = () => {
      setOpsConfig(getOperationsConfig());
    };
    window.addEventListener(OPERATIONS_CONFIG_EVENT, handleOpsUpdate);
    return () => window.removeEventListener(OPERATIONS_CONFIG_EVENT, handleOpsUpdate);
  }, []);

  // Countdown timer for 2-Way Verification code resend
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Strict role selector: Clears credentials and enforces verification gates without prefilling sensitive identifiers
  const handleSelectRole = (role: ClinicalRole) => {
    setPortalRole(role);
    setError(null);
    setSuccessMessage(null);
    setLoginPassword('');
    setMedicalLicenseId('');
    setClinicalPin('');
    setAdminMasterKey('');
    setClaimPasskeyInput('');
    setSignupFullName('');
    setSignupEmail('');
    setSignupLicenseId('');
    setPatientSecurityPin('');
    setDoctorClinicalPin('');
    setAdminSignupMasterKey('');
    setAdminSignupPin('');
  };

  // Launch sign in with specific role
  const openSignInWithRole = (role: ClinicalRole) => {
    handleSelectRole(role);
    setError(null);
    setSuccessMessage(null);
    setActiveCard('signin');
  };

  // Google Social Sign In (Stores real Google account)
  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);

    // 100% Security Restriction: Social shortcuts cannot bypass Doctor or Admin gates
    if (portalRole === 'doctor' || portalRole === 'admin') {
      setError("SECURITY RESTRICTION: Privileged Health Worker & Administrator consoles are 100% restricted. Consumer social shortcuts cannot bypass clinical licensing verification or admin master passkeys.");
      setIsLoading(false);
      return;
    }

    try {
      const socialUser = await signInWithSocial(googleProvider);
      const idToken = await socialUser.getIdToken();
      const verifiedUser = await api.auth.socialLogin({
        email: socialUser.email || '',
        displayName: socialUser.displayName || 'Doctorian User',
        photoURL: socialUser.photoURL || undefined,
        providerId: 'google',
        idToken
      });
      if (rememberMe) {
        trustDevice(true);
      }
      setSuccessMessage(`Google ID cryptographically verified. Welcome, ${verifiedUser.displayName}.`);
      notifyLoginInGmail(verifiedUser).catch(() => {});
      await new Promise(r => setTimeout(r, 600));
      setActiveCard('none');
      onSuccess(verifiedUser);
    } catch (err: any) {
      if (err?.isCancelled || err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        setError(err?.message || "Google sign-in popup was closed before completing authentication. Try again or sign in with email.");
      } else {
        console.warn("Google OAuth notice:", err?.code || err?.message);
        setError(err?.message || "Google authentication could not be verified. Please try again or use email sign-in.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Apple Social Sign In (Requires real federated OAuth token)
  const handleAppleSignIn = async () => {
    setError("Apple Sign-In federation is restricted until your Apple Service ID OAuth certificate is linked. Please sign in with verified email credentials or Google OAuth.");
  };

  // Microsoft Social Sign In (Requires real federated OAuth token)
  const handleMicrosoftSignIn = async () => {
    setError("Microsoft Entra ID federation requires tenant SSO provisioning. Please sign in with verified email credentials or Google OAuth.");
  };

  // Continue without Account (Guest Clinical Mode - Online Server or Seamless Offline Sandbox)
  const handleContinueWithoutAccount = async () => {
    if (rememberMe) {
      trustDevice(true);
    }
    if (onContinueAsGuest) {
      onContinueAsGuest();
    } else {
      const offlineGuest = {
        id: 'offline-guest-local',
        email: 'guest.clinical@doctorian.local',
        displayName: 'Guest Clinical Explorer (Offline)',
        role: 'guest',
        isGuest: true,
        isDoctor: false
      };
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          onSuccess(offlineGuest as any);
        } else {
          const res = await fetch('/api/auth/guest', { method: 'POST', credentials: 'include' });
          const data = await res.json();
          onSuccess((data?.user || offlineGuest) as any);
        }
      } catch {
        onSuccess(offlineGuest as any);
      }
    }
    setActiveCard('none');
  };

  // Hardware Biometric Passkey (Real WebAuthn only — no simulation bypass)
  const handleBiometricAuth = async () => {
    setIsBiometricLoading(true);
    setError(null);
    setSuccessMessage(null);
    const targetEmail = loginIdentifier.trim();
    if (!targetEmail) {
      setError("Enter your registered email first to look up your hardware passkey.");
      setIsBiometricLoading(false);
      return;
    }

    try {
      if (typeof window === 'undefined' || !window.PublicKeyCredential) {
        throw new Error("Hardware WebAuthn passkeys are not available in this browser context. Sign in with your verified password.");
      }
      const optionsRes = await api.auth.webauthn.loginOptions(targetEmail);
      const challengeData = optionsRes.options || optionsRes;
      const authResp = await startAuthentication({ optionsJSON: challengeData });
      const verifyRes = await api.auth.webauthn.loginVerify(authResp, null, targetEmail, challengeData.challenge);
      if (verifyRes.verified && verifyRes.user) {
        setSuccessMessage("Hardware biometric passkey verified!");
        notifyLoginInGmail(verifyRes.user).catch(() => {});
        await new Promise(r => setTimeout(r, 600));
        setActiveCard('none');
        onSuccess(verifyRes.user);
        return;
      }
      throw new Error("Hardware passkey signature was rejected.");
    } catch (err: any) {
      setError(err.message || "Hardware passkey verification failed. Please sign in with your verified credentials.");
    } finally {
      setIsBiometricLoading(false);
    }
  };

  // Real Sign In submit handler: server-verified login + server-verified privileged keys
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!loginIdentifier.trim() || !loginPassword.trim()) {
      setError("Please enter both your email address and password.");
      return;
    }

    if (portalRole === 'doctor') {
      if (!medicalLicenseId.trim() || !clinicalPin.trim()) {
        setError("ACCESS RESTRICTED: Valid Medical Council License ID and Clinical PIN are strictly required.");
        return;
      }
      if (!isValidClinicianLicense(medicalLicenseId.trim())) {
        setError("ACCESS DENIED: Invalid Medical Council License ID format (e.g. UMDPC-MD-94021).");
        return;
      }
    }

    if (portalRole === 'admin' && !adminMasterKey.trim()) {
      setError("ACCESS RESTRICTED: Administrator Master Authorization Passkey is required.");
      return;
    }

    setIsLoading(true);
    try {
      const result: any = await api.auth.login(loginIdentifier.trim(), loginPassword, {
        portalRole,
        licenseNumber: portalRole === 'doctor' ? medicalLicenseId.trim().toUpperCase() : undefined,
        securityPin: portalRole === 'doctor' ? clinicalPin.trim() : undefined,
        adminMasterKey: portalRole === 'admin' ? adminMasterKey.trim() : undefined,
      });

      if (result?.requireTwoWayVerification) {
        setTwoWayChallenge({
          challengeId: result.challengeId,
          email: result.email,
          role: result.role,
          displayName: result.displayName,
          previewCode: result.previewCode,
          previewVerifyLink: result.previewVerifyLink,
          activeTrustedDevicesCount: result.activeTrustedDevicesCount,
          message: result.message,
          flow: 'login'
        });
        setTwoWayCodeInput('');
        setResendCooldown(60);
        setActiveCard('two_way_verification');
        setSuccessMessage(
          result.activeTrustedDevicesCount > 0
            ? `Verification alert pushed to ${result.activeTrustedDevicesCount} active device(s) and emailed to ${result.email}.`
            : `Two-Way Verification Code dispatched to ${result.email}.`
        );
        return;
      }

      const user = result;

      // Verify exclusive identity & server-side step-up key when entering admin or clinical portal
      if (portalRole === 'admin') {
        if (user.email?.toLowerCase() !== 'josephhaxzy@gmail.com') {
          await api.auth.logout();
          throw new Error("SECURITY VIOLATION: Exclusive Admin policy restricts Administrator access solely to Josephhaxzy@gmail.com.");
        }
        await api.auth.verifyPrivileged('admin', adminMasterKey.trim(), user.email);
      } else if (portalRole === 'doctor') {
        if (!['doctor', 'nurse', 'admin'].includes(user.role)) {
          await api.auth.logout();
          throw new Error("ACCESS DENIED: Account is not a licensed clinician. Use Patient portal.");
        }
        await api.auth.verifyPrivileged('doctor', clinicalPin.trim(), user.email);
      }

      if (rememberMe) {
        trustDevice(true);
      }
      setSuccessMessage(`Authentication confirmed. Welcome, ${user.displayName || user.email}!`);
      notifyLoginInGmail(user).catch(() => {});
      await new Promise(r => setTimeout(r, 550));
      setActiveCard('none');
      onSuccess(user, false);
    } catch (err: any) {
      setError(err.message || "Invalid credentials. Unauthorized access restricted.");
    } finally {
      setIsLoading(false);
    }
  };

  // Real Sign Up submit handler: Anti-Fake-Registration PoW + Human Puzzle + Server Validation
  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!signupFullName.trim() || signupFullName.trim().length < 3) {
      setError("Please enter your real full legal name (minimum 3 characters).");
      return;
    }

    if (!signupEmail.trim() || isDisposableEmail(signupEmail)) {
      setError("Disposable, temporary, or test email domains are blocked. Please use a genuine email address.");
      return;
    }

    const strength = validatePasswordStrength(signupPassword, {
      email: signupEmail,
      fullName: signupFullName
    });
    if (!strength.isStrong) {
      setError(`Password needs strengthening: ${strength.missingRequirements.join(', ')}.`);
      return;
    }

    if (signupPassword !== signupConfirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    // Strict Role-Specific Format Validations
    if (portalRole === 'user') {
      if (isWeakSecurityPin(patientSecurityPin)) {
        setError("Choose a stronger 6-digit Security PIN (avoid sequences like 123456 or repeated digits like 111111).");
        return;
      }
    } else if (portalRole === 'doctor') {
      if (!isValidClinicianLicense(signupLicenseId)) {
        setError("Enter a valid Medical Council License ID (e.g. UMDPC-MD-12345, UNMC-RN-4567, AHPC-LAB-3310, PSU-PH-2209).");
        return;
      }
      if (isWeakSecurityPin(doctorClinicalPin)) {
        setError("Choose a stronger 6-digit Clinical PIN (avoid sequences like 123456 or repeated digits).");
        return;
      }
    } else if (portalRole === 'admin') {
      if (!adminSignupMasterKey.trim()) {
        setError("Administrator Registration requires your Master Admin Security Authorization Key.");
        return;
      }
      if (isWeakSecurityPin(adminSignupPin)) {
        setError("Choose a stronger 6-digit Admin Security PIN (avoid sequences like 123456 or repeated digits).");
        return;
      }
    }

    if (!regChallenge || !puzzleAnswer.trim()) {
      setError("Please complete the anti-bot human verification puzzle.");
      return;
    }

    setIsLoading(true);
    try {
      const powNonce = await solveRegistrationPow(
        regChallenge.challengeId,
        regChallenge.salt,
        regChallenge.difficulty
      );

      let pin = patientSecurityPin.trim();
      let licenseNumber: string | undefined = undefined;
      let facility: string | undefined = undefined;
      let specialty: string | undefined = undefined;
      let masterKey: string | undefined = undefined;

      if (portalRole === 'doctor') {
        pin = doctorClinicalPin.trim();
        licenseNumber = signupLicenseId.trim().toUpperCase();
        facility = doctorFacility.trim() || 'Mulago National Referral Hospital';
        specialty = doctorSpecialty.trim() || 'General Medicine';
      } else if (portalRole === 'admin') {
        pin = adminSignupPin.trim();
        masterKey = adminSignupMasterKey.trim();
        facility = 'Doctorian National Medical Headquarters';
      }

      const result: any = await api.auth.signup(
        signupEmail.trim(),
        signupPassword,
        signupFullName.trim(),
        portalRole === 'doctor' ? 'doctor' : (portalRole === 'admin' ? 'admin' : 'patient'),
        signupPhone.trim() || undefined,
        {
          licenseNumber,
          facility,
          specialty,
          address: signupAddress.trim() || undefined,
          mentorName: portalRole === 'user' ? (signupMentorName.trim() || undefined) : undefined,
          mentorPhone: portalRole === 'user' ? (signupMentorPhone.trim() || undefined) : undefined,
          securityPin: pin,
          adminMasterKey: masterKey,
          challengeId: regChallenge.challengeId,
          powNonce,
          puzzleAnswer: puzzleAnswer.trim(),
          honeypot
        }
      );

      if (result?.requireTwoWayVerification) {
        setTwoWayChallenge({
          challengeId: result.challengeId,
          email: result.email,
          role: result.role,
          displayName: result.displayName,
          previewCode: result.previewCode,
          previewVerifyLink: result.previewVerifyLink,
          activeTrustedDevicesCount: result.activeTrustedDevicesCount,
          message: result.message,
          flow: 'signup'
        });
        setTwoWayCodeInput('');
        setResendCooldown(60);
        setActiveCard('two_way_verification');
        setSuccessMessage(`Two-Way Verification Code dispatched to ${result.email}.`);
        return;
      }

      const user = result;
      if (user.status === 'pending_verification') {
        setSuccessMessage(
          user.pendingMessage ||
            "Clinician registration received and quarantined for Hospital Admin & Medical Council license verification before login is enabled."
        );
        loadRegistrationChallenge();
        return;
      }

      if (rememberMe) {
        trustDevice(true);
      }
      notifyLoginInGmail(user).catch(() => {});

      if (Array.isArray((user as any).recoveryCodes) && (user as any).recoveryCodes.length > 0) {
        setSignupRecoveryCodes((user as any).recoveryCodes);
        setPendingSignedUpUser(user);
        setAckRecoverySaved(false);
        setCopiedSignupCodes(false);
        setSuccessMessage("Verified registration complete! Save your 8 Emergency Backup Keys.");
        return;
      }

      setSuccessMessage("Registration complete! Welcome to Doctorian AI.");
      await new Promise(r => setTimeout(r, 600));
      setActiveCard('none');
      onSuccess(user, true);
    } catch (err: any) {
      setError(err.message || "Failed to create account.");
      loadRegistrationChallenge();
    } finally {
      setIsLoading(false);
    }
  };

  // Two-Way Verification Code Submission Handler
  const handleTwoWayVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoWayChallenge) return;
    setError(null);
    setSuccessMessage(null);

    const clean = twoWayCodeInput.trim().replace(/\D/g, '');
    if (clean.length !== 6) {
      setError("Please enter the complete 6-digit Two-Way Verification Code.");
      return;
    }

    setIsVerifying2FA(true);
    try {
      const res = await api.auth.verify2FA(twoWayChallenge.challengeId, clean);

      if (res.pendingVerification) {
        setSuccessMessage(res.message || "Clinician account verified and awaiting Hospital Admin approval.");
        setActiveCard('signin');
        setTwoWayChallenge(null);
        return;
      }

      if (res.user) {
        if (rememberMe) {
          trustDevice(true);
        }
        notifyLoginInGmail(res.user).catch(() => {});

        if (Array.isArray(res.recoveryCodes) && res.recoveryCodes.length > 0) {
          setSignupRecoveryCodes(res.recoveryCodes);
          setPendingSignedUpUser(res.user);
          setAckRecoverySaved(false);
          setActiveCard('none');
          return;
        }

        setSuccessMessage(`Two-Way Verification verified! Welcome, ${res.user.displayName || res.user.email}!`);
        await new Promise(r => setTimeout(r, 550));
        setActiveCard('none');
        onSuccess(res.user, twoWayChallenge.flow === 'signup');
      }
    } catch (err: any) {
      setError(err?.message || "Invalid or expired verification code. Please check your email and try again.");
    } finally {
      setIsVerifying2FA(false);
    }
  };

  const handleResendTwoWayCode = async () => {
    if (!twoWayChallenge || resendCooldown > 0) return;
    setError(null);
    setIsLoading(true);
    try {
      if (twoWayChallenge.flow === 'login') {
        const result: any = await api.auth.login(loginIdentifier.trim(), loginPassword);
        if (result?.challengeId) {
          setTwoWayChallenge((prev) => prev ? {
            ...prev,
            challengeId: result.challengeId,
            previewCode: result.previewCode,
            previewVerifyLink: result.previewVerifyLink
          } : null);
          setResendCooldown(60);
          setSuccessMessage(`Fresh Gmail verification link & code dispatched to ${twoWayChallenge.email}.`);
        }
      } else {
        setSuccessMessage(`Please resubmit registration to obtain a fresh verification link.`);
        setActiveCard('signup');
      }
    } catch (err: any) {
      setError(err?.message || "Failed to resend verification code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMagicLink = async (identifier: string, purpose: 'login' | 'recovery' = 'login') => {
    const clean = identifier.trim();
    if (!clean) {
      if (purpose === 'recovery') setRecoveryModalError('Please enter your registered Gmail, email, or phone first.');
      else setError('Please enter your registered Gmail or email address first.');
      return;
    }
    setIsSendingMagicLink(true);
    setRecoveryModalError(null);
    setError(null);
    try {
      const res = await api.auth.sendMagicLink(clean, purpose);
      if (purpose === 'recovery') {
        setForgotPreviewVerifyLink(res.previewVerifyLink || null);
        setRecoveryModalSuccess(res.message || 'One-click Gmail verification link sent.');
      } else {
        if (res.previewVerifyLink) {
          setTwoWayChallenge((prev) => prev ? { ...prev, previewVerifyLink: res.previewVerifyLink } : null);
        }
        setSuccessMessage(res.message || 'One-click Gmail verification link sent. Tap it to sign in automatically.');
      }
    } catch (err: any) {
      const msg = err?.message || 'Could not send Gmail verification link.';
      if (purpose === 'recovery') setRecoveryModalError(msg);
      else setError(msg);
    } finally {
      setIsSendingMagicLink(false);
    }
  };

  // Multi-factor Account Recovery flow (Gmail Link / Email / SMS OTP / Emergency Backup Key / Admin Escalation)
  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoveryModalError(null);
    setRecoveryModalSuccess(null);
    setForgotPreviewCode(null);
    setForgotPreviewVerifyLink(null);
    setSuccessMessage(null);
    setRecoveryLockedOut(false);
    if (!forgotEmail.trim()) {
      setRecoveryModalError("Please enter your registered email, recovery email, or phone number.");
      return;
    }
    setIsLoading(true);
    try {
      const res = await api.auth.forgotPassword(forgotEmail.trim(), recoveryChannel);
      setMaskedPhoneNotice(res.maskedPhone || null);
      setForgotPreviewCode(res.previewCode || null);
      setForgotPreviewVerifyLink(res.previewVerifyLink || null);
      setResetCode('');
      setBackupKeyInput('');
      setRecoveryModalSuccess(res.message || "Recovery link & challenge issued.");
      setForgotStep('verify');
    } catch (err: any) {
      setRecoveryModalError(err.message || "Failed to dispatch recovery challenge.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoveryModalError(null);
    setRecoveryModalSuccess(null);
    if (!forgotEmail.trim()) {
      setRecoveryModalError("Please enter your registered email or phone number.");
      return;
    }
    if (recoveryVerifyMode === 'otp' && recoveryLockedOut) {
      setRecoveryModalError("OTP verification is locked after 3 failed attempts. Switch to Backup Key or Escalate to Admin.");
      return;
    }
    const credentialValue = recoveryVerifyMode === 'backup_code' ? backupKeyInput.trim() : resetCode.trim();
    if (recoveryVerifyMode === 'otp' && credentialValue.length < 6) {
      setRecoveryModalError("Please enter the complete 6-digit verification code.");
      return;
    }
    if (recoveryVerifyMode === 'backup_code' && credentialValue.length < 8) {
      setRecoveryModalError("Please enter your complete single-use Emergency Backup Key (XXXX-XXXX).");
      return;
    }
    setIsLoading(true);
    try {
      const res = await api.auth.verifyResetCode(forgotEmail.trim(), credentialValue, recoveryVerifyMode);
      if (!res?.token) throw new Error("Invalid recovery token received.");
      setResetToken(res.token);
      setNewPassword('');
      setNewPasswordConfirm('');
      setRecoveryLockedOut(false);
      setForgotPreviewCode(null);
      setRecoveryModalSuccess(
        recoveryVerifyMode === 'backup_code'
          ? `Backup Recovery Key verified (${res.remainingBackupKeys ?? 0} remaining). Create a strong new password.`
          : "Verification confirmed. Create a strong new password."
      );
      setForgotStep('reset');
    } catch (err: any) {
      const msg = String(err?.message || 'Verification failed.');
      if (msg.toLowerCase().includes('locked') || msg.toLowerCase().includes('too many')) {
        setRecoveryLockedOut(true);
      }
      setRecoveryModalError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoveryModalError(null);
    setRecoveryModalSuccess(null);
    const strength = validatePasswordStrength(newPassword);
    if (!strength.isStrong) {
      setRecoveryModalError(`Password must meet security rules: ${strength.missingRequirements.join(', ')}.`);
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setRecoveryModalError("Passwords do not match. Please verify both entries.");
      return;
    }
    if (!resetToken) {
      setRecoveryModalError("Reset session expired. Request a new recovery challenge.");
      return;
    }
    setIsLoading(true);
    try {
      await api.auth.resetPassword(resetToken, newPassword);
      const updatedMsg = "Password updated and all prior sessions revoked. Sign in with your new credentials.";
      setRecoveryModalSuccess(updatedMsg);
      setSuccessMessage(updatedMsg);
      if (forgotEmail.includes('@')) {
        setLoginIdentifier(forgotEmail.trim());
      }
      setLoginPassword('');
      setNewPassword('');
      setNewPasswordConfirm('');
      setResetToken(null);
      setForgotPreviewCode(null);
      setTimeout(() => {
        setShowForgotModal(false);
        setForgotStep('request');
        setRecoveryModalError(null);
        setRecoveryModalSuccess(null);
        setActiveCard('signin');
      }, 1100);
    } catch (err: any) {
      setRecoveryModalError(err.message || "Failed to update password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-[100dvh] w-full relative overflow-y-auto overflow-x-hidden overscroll-y-contain scroll-smooth bg-[#16294b] text-white">
      {/* Fixed Backdrop & Soft Twilight Sapphire Overlays */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: `radial-gradient(ellipse at 50% 20%, rgba(14, 165, 233, 0.26) 0%, rgba(22, 41, 75, 0.78) 78%), url('/doctorian_auth_bg.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-[#132546]/55 via-[#182e57]/52 to-[#122240]/75" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_40%,rgba(56,189,248,0.18),transparent_48%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_40%,rgba(59,130,246,0.18),transparent_48%)]" />
      </div>

      <div className="min-h-full w-full relative z-10 flex flex-col justify-between">

      {/* ========================================================================= */}
      {/* TOP HEADER SECTION (Matches Photo Screen 2 Layout)                        */}
      {/* ========================================================================= */}
      <header className="relative z-10 w-full pt-5 pb-2 px-4 sm:px-8 max-w-6xl mx-auto flex flex-col items-center">
        {/* Top Control Bar: Role Tiers, Language Selector & Passkey */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5 mb-5 text-xs">
          <div className="flex items-center gap-2">
            {/* Clinical Role Selector */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#081534]/95 border border-cyan-500/35 backdrop-blur-md shadow-lg">
              <button
                type="button"
                onClick={() => handleSelectRole('user')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  portalRole === 'user'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('Patient')}
              </button>
              <button
                type="button"
                onClick={() => handleSelectRole('doctor')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  portalRole === 'doctor'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('Doctor')}
              </button>
              <button
                type="button"
                onClick={() => handleSelectRole('admin')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  portalRole === 'admin'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('Admin')}
              </button>
            </div>
          </div>

          {/* Right controls: Interactive Language Selector + Passkey + Settings */}
          <div className="flex items-center gap-2">
            <div className="relative flex items-center" data-no-translate>
              <Globe size={13} className="absolute left-3 text-cyan-400 pointer-events-none" />
              <select
                aria-label={t('Language')}
                value={authLang}
                onChange={(e) => setAuthLang(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#09183a]/95 border border-cyan-500/40 text-white hover:border-cyan-400 text-xs font-bold transition-all cursor-pointer shadow-lg focus:outline-none max-w-[150px] truncate"
                title={t('Language')}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-slate-900 text-white">
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleBiometricAuth}
              disabled={isBiometricLoading}
              title="Hardware WebAuthn Passkey"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900/60 hover:border-cyan-400 text-xs font-bold transition-all cursor-pointer shadow-sm"
            >
              <Fingerprint size={13} className="text-cyan-400" />
              <span className="hidden sm:inline">Passkey</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              title="AES-256 Enclave Configuration"
              className="p-2 rounded-xl bg-[#09183a]/90 border border-slate-700/80 hover:border-cyan-500 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              <Sliders size={14} />
            </button>
          </div>
        </div>

        {/* Center Brand Lockup Matching Photo Screen 2 */}
        <div className="flex flex-col items-center text-center relative w-full">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[1.4rem] bg-gradient-to-b from-[#0d2455] to-[#050d24] p-2.5 border-2 border-cyan-400/45 shadow-[0_14px_35px_rgba(6,182,212,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] flex items-center justify-center mb-3">
            <img
              src="/logo.png"
              alt="Doctorian Medical AI Logo"
              className="w-full h-full object-contain drop-shadow-[0_0_12px_rgba(34,211,238,0.6)]"
            />
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white flex items-center gap-2">
            <span>Doctorian</span>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400 drop-shadow-[0_0_15px_rgba(6,182,212,0.6)]">
              AI
            </span>
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm font-semibold tracking-wide mt-1">
            {t('Smart Healthcare. Better Life.')}
          </p>
        </div>

        {/* Global Feedback Banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              key="auth-error-banner"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-3 px-4 py-2.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2 max-w-md backdrop-blur-md"
            >
              <AlertCircle size={15} className="shrink-0 text-rose-400" />
              <span>{error}</span>
            </motion.div>
          )}
          {successMessage && (
            <motion.div
              key="auth-success-banner"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-3 px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 text-xs flex items-center gap-2 max-w-md backdrop-blur-md"
            >
              <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
              <span>{successMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ========================================================================= */}
      {/* MAIN CENTER SECTION                                                       */}
      {/* Cards are shown when user clicks button, and disappear after process done */}
      {/* ========================================================================= */}
      <main className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 py-4 sm:py-6 flex-1 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {/* VIEW A: LANDING HERO ACTION VIEW (Shown when activeCard === 'none') */}
          {activeCard === 'none' && (
            <motion.div
              key="hero-action-view"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              className="max-w-2xl mx-auto w-full text-center space-y-6"
            >
              {/* Central Glass Card with Trigger Buttons */}
              <div className="rounded-[2.5rem] p-7 sm:p-10 bg-[#06122e]/92 backdrop-blur-2xl border border-cyan-400/30 shadow-[0_24px_64px_-16px_rgba(2,6,23,0.82),0_0_36px_-10px_rgba(34,211,238,0.2)]">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-bold uppercase tracking-wider mb-4">
                  <ShieldCheck size={14} className="text-cyan-400" />
                  <span>Authorized Healthcare Workstation</span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2">
                  Secure Clinical Intelligence
                </h2>

                <p className="text-sm text-slate-300 max-w-lg mx-auto leading-relaxed mb-8">
                  Sign in to your registered workstation account or create a verified profile. All data is protected with quantum encryption and role-based access control.
                </p>

                {/* The Primary Action Buttons That Show The Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md mx-auto">
                  {/* Button 1: Show Sign In Card */}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMessage(null);
                      setActiveCard('signin');
                    }}
                    className="doctorian-cta-btn py-4 px-6 text-sm tracking-wide flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <Lock size={18} />
                    <span>{t('Sign In')}</span>
                    <ArrowRight size={16} />
                  </button>

                  {/* Button 2: Show Sign Up Card */}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMessage(null);
                      setActiveCard('signup');
                    }}
                    className="doctorian-dark-btn py-4 px-6 border-cyan-400/50 hover:border-cyan-300 text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <UserPlus size={18} className="text-cyan-400" />
                    <span>{t('Create Account')}</span>
                  </button>
                </div>

                {/* PROMINENT: Continue without Account on Landing */}
                <div className="max-w-md mx-auto pt-3">
                  <button
                    type="button"
                    onClick={handleContinueWithoutAccount}
                    className="w-full py-3.5 px-6 rounded-2xl bg-[#041a2f]/90 hover:bg-[#072c4f] border-2 border-b-[4px] border-emerald-400/60 hover:border-emerald-300 text-white font-bold text-xs sm:text-sm tracking-wide shadow-[0_0_20px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2.5 transition-all cursor-pointer group"
                  >
                    <Stethoscope size={17} className="text-emerald-400 group-hover:rotate-12 transition-transform" />
                    <span>{t('Continue without Account (Guest Clinical Mode)')}</span>
                    <Sparkles size={14} className="text-cyan-300" />
                  </button>
                </div>

                {/* 100% Restricted Clinical Gateways Section */}
                <div className="mt-8 pt-6 border-t border-slate-800/80">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <p className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
                      Workstation Access Tiers • 100% Restricted Security
                    </p>
                    <span className="text-[9px] font-mono text-cyan-400 bg-cyan-950/70 border border-cyan-700/50 px-2 py-0.5 rounded-full">
                      VERIFIED ACCESS
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {/* Admin Account Card - 100% RESTRICTED */}
                    <button
                      type="button"
                      onClick={() => openSignInWithRole('admin')}
                      className="p-3 rounded-xl bg-slate-900/80 border border-amber-500/40 hover:border-amber-400 hover:bg-slate-800/90 transition-all text-left group cursor-pointer relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-black uppercase text-amber-300 bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 rounded font-mono flex items-center gap-1">
                          <Lock size={9} />
                          <span>100% RESTRICTED</span>
                        </span>
                        <ArrowRight size={12} className="text-slate-500 group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <p className="text-xs font-bold text-white truncate">Administrator Console</p>
                      <p className="text-[10px] text-amber-200/80 font-mono truncate">Requires Master Passkey</p>
                    </button>

                    {/* Doctor Account Card - 100% RESTRICTED */}
                    <button
                      type="button"
                      onClick={() => openSignInWithRole('doctor')}
                      className="p-3 rounded-xl bg-slate-900/80 border border-cyan-500/40 hover:border-cyan-400 hover:bg-slate-800/90 transition-all text-left group cursor-pointer relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-black uppercase text-cyan-300 bg-cyan-500/20 border border-cyan-500/40 px-1.5 py-0.5 rounded font-mono flex items-center gap-1">
                          <Lock size={9} />
                          <span>100% RESTRICTED</span>
                        </span>
                        <ArrowRight size={12} className="text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <p className="text-xs font-bold text-white truncate">Health Worker Station</p>
                      <p className="text-[10px] text-cyan-200/80 font-mono truncate">UMDPC License & PIN</p>
                    </button>

                    {/* Patient Account Card */}
                    <button
                      type="button"
                      onClick={() => openSignInWithRole('user')}
                      className="p-3 rounded-xl border border-slate-700/80 hover:border-cyan-500/60 transition-all text-left group cursor-pointer shadow-sm hover:brightness-110 bg-[#160c2b]"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-black uppercase text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 rounded font-mono">
                          PATIENT
                        </span>
                        <ArrowRight size={12} className="text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <p className="text-xs font-bold text-white truncate">Patient Workstation</p>
                      <p className="text-[10px] text-slate-300 font-mono truncate">General Care Triage</p>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* VIEW B: SIGN IN CARD */}
          {activeCard === 'signin' && (
            <motion.div
              key="signin-card-view"
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="max-w-md mx-auto w-full"
            >
              <div className="rounded-3xl bg-[#071530]/92 backdrop-blur-2xl border border-cyan-400/30 shadow-[0_24px_64px_-16px_rgba(2,6,23,0.82),0_0_36px_-10px_rgba(34,211,238,0.2)] p-6 sm:p-8 relative">
                {/* Segmented Auth Switcher (Register brought into Login Page) */}
                <div className="grid grid-cols-2 p-1 mb-5 bg-[#081534]/95 rounded-xl border border-cyan-500/35">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMessage(null);
                      setActiveCard('signin');
                    }}
                    className="py-2.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md"
                  >
                    <LogIn size={15} />
                    <span>{t('Log In')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMessage(null);
                      setActiveCard('signup');
                    }}
                    className="py-2.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 text-slate-300 hover:text-white"
                  >
                    <UserPlus size={15} />
                    <span>{t('Register')}</span>
                  </button>
                </div>

                {/* Card Header: Welcome Back! / Sign in to your account */}
                <div className="text-center mb-4">
                  <h2 className="text-2xl font-black tracking-tight text-white">{t('Welcome Back!')}</h2>
                  <p className="text-xs sm:text-sm text-slate-200 mt-1 font-medium">
                    {t('Sign in to your account')}
                  </p>
                </div>

                {/* Role Identity Selector in Sign In */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#061533] border border-slate-700/60 mb-4 text-xs">
                  <button
                    type="button"
                    onClick={() => handleSelectRole('user')}
                    className={`flex-1 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      portalRole === 'user' ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <User size={13} />
                    <span>{t('Patient')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectRole('doctor')}
                    className={`flex-1 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      portalRole === 'doctor' ? 'bg-emerald-500 text-slate-950 font-bold shadow-xs' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Stethoscope size={13} />
                    <span>{t('Doctor')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectRole('admin')}
                    className={`flex-1 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      portalRole === 'admin' ? 'bg-purple-500 text-slate-950 font-bold shadow-xs' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <ShieldAlert size={13} />
                    <span>{t('Admin')}</span>
                  </button>
                </div>

                {/* Restricted Role Alert Badge (Doctor / Admin) */}
                {portalRole !== 'user' && (
                  <div className={`mb-4 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2.5 border ${
                    portalRole === 'doctor'
                      ? 'bg-cyan-950/60 border-cyan-500/40 text-cyan-200'
                      : 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                  }`}>
                    <ShieldCheck size={16} className={`shrink-0 ${portalRole === 'doctor' ? 'text-cyan-400' : 'text-amber-400'}`} />
                    <span className="text-[11px] leading-tight font-medium">
                      {portalRole === 'doctor'
                        ? 'Clinician Access: Uganda Medical Council (UMDPC) License ID & PIN required.'
                        : 'System Administrator Master Authorization Key required.'}
                    </span>
                  </div>
                )}

                {/* Remembered Accounts Quick-Recall Strip (Metadata Only — Still Requires Password/Passkey) */}
                {(() => {
                  const savedAccounts: RememberedAccount[] = getRememberedAccounts();
                  if (savedAccounts.length === 0) return null;
                  return (
                    <div className="mb-4 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        Remembered Accounts on This Device
                      </p>
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                        {savedAccounts.map((acc) => {
                          const isSelected = loginIdentifier.trim().toLowerCase() === acc.email;
                          return (
                            <button
                              key={acc.email}
                              type="button"
                              onClick={() => {
                                const mappedRole: ClinicalRole =
                                  acc.role === 'admin' ? 'admin' :
                                  (acc.role === 'doctor' || acc.role === 'nurse') ? 'doctor' : 'user';
                                setPortalRole(mappedRole);
                                setLoginIdentifier(acc.email);
                                setError(null);
                              }}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-left transition-all cursor-pointer shrink-0 ${
                                isSelected
                                  ? 'bg-cyan-500/20 border-cyan-400 text-white'
                                  : 'bg-[#09183a]/80 border-slate-700/80 text-slate-300 hover:border-cyan-400/50'
                              }`}
                            >
                              <span className="w-6 h-6 rounded-lg bg-blue-600/80 text-white text-[10px] font-black flex items-center justify-center uppercase shrink-0">
                                {(acc.displayName || acc.email).slice(0, 1)}
                              </span>
                              <span className="min-w-0">
                                <span className="block text-[11px] font-bold leading-tight truncate max-w-[125px]">
                                  {acc.displayName}
                                </span>
                                <span className="block text-[9px] text-slate-400 uppercase tracking-wider">
                                  {acc.role}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Sign In Form */}
                <form onSubmit={handleSignInSubmit} className="space-y-3.5">
                  {/* Thick Input: Email or Phone Number */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-300">
                      <Mail size={17} />
                    </div>
                    <input
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder={t('Email or Phone Number')}
                      className="w-full pl-11 pr-4 py-3.5 bg-[#09183a]/95 border-2 border-blue-400/40 rounded-2xl text-sm text-white placeholder-slate-400 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 transition-all"
                    />
                  </div>

                  {/* Thick Input: Password */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-300">
                      <Lock size={17} />
                    </div>
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={t('Password')}
                      className="w-full pl-11 pr-11 py-3.5 bg-[#09183a]/95 border-2 border-blue-400/40 rounded-2xl text-sm text-white placeholder-slate-400 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showLoginPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  {/* RESTRICTED: Doctor License & PIN Verification */}
                  {portalRole === 'doctor' && (
                    <div className="space-y-3 pt-1 border-t border-cyan-500/20">
                      {!privilegedStatus.doctorConfigured && (
                        <div className="p-3 rounded-2xl bg-cyan-950/60 border border-cyan-400/40 space-y-2 text-left">
                          <p className="text-[11px] font-bold text-cyan-200">
                            First-Run Facility Setup: No Clinical Gate PIN configured yet. Initialize it now:
                          </p>
                          <div className="flex items-center gap-2">
                            <input
                              type="password"
                              value={claimPasskeyInput}
                              onChange={(e) => setClaimPasskeyInput(e.target.value)}
                              placeholder="Set 4–12 char Facility Clinical PIN"
                              className="flex-1 px-3 py-2 bg-[#061533] border border-cyan-400/40 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-cyan-300"
                            />
                            <button
                              type="button"
                              disabled={isClaimingPasskey || claimPasskeyInput.trim().length < 4}
                              onClick={async () => {
                                setIsClaimingPasskey(true);
                                setError(null);
                                try {
                                  const res = await api.auth.claimPrivilegedPasskey('doctor', claimPasskeyInput.trim());
                                  setPrivilegedStatus(res.status);
                                  setClinicalPin(claimPasskeyInput.trim());
                                  setClaimPasskeyInput('');
                                  setSuccessMessage('Facility Clinical Gate PIN provisioned cleanly.');
                                } catch (err: any) {
                                  setError(err?.message || 'Failed to initialize Clinical PIN.');
                                } finally {
                                  setIsClaimingPasskey(false);
                                }
                              }}
                              className="px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {isClaimingPasskey ? 'Saving...' : 'Initialize'}
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-cyan-400">
                          <Stethoscope size={16} />
                        </div>
                        <input
                          type="text"
                          required
                          value={medicalLicenseId}
                          onChange={(e) => setMedicalLicenseId(e.target.value)}
                          placeholder="UMDPC License ID (e.g. UMDPC-MD-12345)"
                          className="w-full pl-11 pr-4 py-3 bg-cyan-950/50 border border-cyan-500/50 rounded-2xl text-xs text-white placeholder-cyan-200/50 focus:outline-none focus:border-cyan-400 font-mono"
                        />
                      </div>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-cyan-400">
                          <KeyRound size={16} />
                        </div>
                        <input
                          type="password"
                          required
                          value={clinicalPin}
                          onChange={(e) => setClinicalPin(e.target.value)}
                          placeholder="Facility Clinical PIN"
                          className="w-full pl-11 pr-4 py-3 bg-cyan-950/50 border border-cyan-500/50 rounded-2xl text-xs text-white placeholder-cyan-200/50 focus:outline-none focus:border-cyan-400 font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {/* RESTRICTED: Admin Master Authorization Key */}
                  {portalRole === 'admin' && (
                    <div className="space-y-3 pt-1 border-t border-amber-500/20">
                      {!privilegedStatus.adminConfigured && (
                        <div className="p-3 rounded-2xl bg-amber-950/60 border border-amber-400/40 space-y-2 text-left">
                          <p className="text-[11px] font-bold text-amber-200">
                            First-Run Admin Gate Setup: Set your Facility Admin Master Key (8+ chars):
                          </p>
                          <div className="flex items-center gap-2">
                            <input
                              type="password"
                              value={claimPasskeyInput}
                              onChange={(e) => setClaimPasskeyInput(e.target.value)}
                              placeholder="Set strong Master Passkey"
                              className="flex-1 px-3 py-2 bg-[#061533] border border-amber-400/40 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-amber-300"
                            />
                            <button
                              type="button"
                              disabled={isClaimingPasskey || claimPasskeyInput.trim().length < 8}
                              onClick={async () => {
                                setIsClaimingPasskey(true);
                                setError(null);
                                try {
                                  const res = await api.auth.claimPrivilegedPasskey('admin', claimPasskeyInput.trim());
                                  setPrivilegedStatus(res.status);
                                  setAdminMasterKey(claimPasskeyInput.trim());
                                  setClaimPasskeyInput('');
                                  setSuccessMessage('Administrator Master Passkey provisioned cleanly.');
                                } catch (err: any) {
                                  setError(err?.message || 'Failed to initialize Admin Master Key.');
                                } finally {
                                  setIsClaimingPasskey(false);
                                }
                              }}
                              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {isClaimingPasskey ? 'Saving...' : 'Initialize'}
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-amber-400">
                          <KeyRound size={16} />
                        </div>
                        <input
                          type="password"
                          required
                          value={adminMasterKey}
                          onChange={(e) => setAdminMasterKey(e.target.value)}
                          placeholder="Master Passkey (Facility Admin)"
                          className="w-full pl-11 pr-4 py-3 bg-amber-950/50 border border-amber-500/50 rounded-2xl text-xs text-white placeholder-amber-200/50 focus:outline-none focus:border-amber-400 font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {/* Options Row: Remember Me & Forgot Password? */}
                  <div className="flex items-center justify-between text-xs pt-1 px-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none text-slate-200 hover:text-white font-medium">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded accent-blue-500 bg-[#09183a] border-cyan-500/50 cursor-pointer"
                      />
                      <span>{t('Remember Me')}</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(loginIdentifier);
                        setShowForgotModal(true);
                      }}
                      className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors cursor-pointer"
                    >
                      {t('Forgot Password?')}
                    </button>
                  </div>

                  {/* Primary Glowing Log In CTA Button Matching Reference Photo */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 px-5 rounded-full doctorian-cta-btn text-white font-bold text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2"
                  >
                    {isLoading ? (
                      <DoctorianLoader size={20} className="text-white" />
                    ) : (
                      <>
                        <span>{t('Log In')}</span>
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </form>

                {/* Divider: or continue with */}
                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-blue-400/20" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-[#09193c] px-3 text-slate-300 font-medium rounded-full">
                      {t('or continue with')}
                    </span>
                  </div>
                </div>

                {/* 3 Thick Square Social Tiles (Google | Microsoft | Apple) Matching Reference Photo */}
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                    title="Continue with Google"
                    aria-label="Continue with Google"
                    className="w-14 h-14 doctorian-thick-tile flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                  >
                    <svg className="w-6 h-6" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={handleMicrosoftSignIn}
                    disabled={isLoading}
                    title="Continue with Microsoft"
                    aria-label="Continue with Microsoft"
                    className="w-14 h-14 doctorian-thick-tile flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                  >
                    <svg className="w-6 h-6" viewBox="0 0 24 24">
                      <rect x="2" y="2" width="9" height="9" fill="#F25022" />
                      <rect x="13" y="2" width="9" height="9" fill="#7FBA00" />
                      <rect x="2" y="13" width="9" height="9" fill="#00A4EF" />
                      <rect x="13" y="13" width="9" height="9" fill="#FFB900" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={handleAppleSignIn}
                    disabled={isLoading}
                    title="Continue with Apple"
                    aria-label="Continue with Apple"
                    className="w-14 h-14 doctorian-thick-tile flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                  >
                    <svg className="w-6 h-6 fill-current text-slate-900 dark:text-white" viewBox="0 0 24 24">
                      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.62-.75 1.04-1.8 0.92-2.85-.9.04-2 .6-2.65 1.35-.58.66-1.09 1.73-.95 2.76 1.01.08 2.05-.51 2.68-1.26z" />
                    </svg>
                  </button>
                </div>

                {/* Card Footer: Don't have an account? Sign Up + Guest Access */}
                <div className="mt-5 pt-4 border-t border-blue-400/15 space-y-3 text-center text-xs">
                  <div className="text-slate-300">
                    <span>{t("Don't have an account?")} </span>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setActiveCard('signup');
                      }}
                      className="text-cyan-400 hover:text-cyan-300 font-bold hover:underline transition-colors cursor-pointer"
                    >
                      {t('Sign Up')}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleContinueWithoutAccount}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border-2 border-b-[3px] border-emerald-400/50 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Stethoscope size={14} className="text-emerald-400" />
                    <span>{t('Continue without Account (Guest Clinical Mode)')}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* VIEW C: SIGN UP CARD WITH 3 DISTINCT REGISTRATION FORMATS */}
          {activeCard === 'signup' && (
            <motion.div
              key="signup-card-view"
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              className="max-w-lg mx-auto w-full flex flex-col items-center justify-center"
            >
              <div className="w-full rounded-3xl bg-[#071530]/85 backdrop-blur-xl border border-cyan-400/25 shadow-[0_24px_64px_-16px_rgba(2,6,23,0.78),0_0_36px_-10px_rgba(34,211,238,0.2)] p-7 sm:p-9 relative overflow-hidden">
                {/* Luminous top hairline accent */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent ${
                    portalRole === 'admin'
                      ? 'via-purple-400/80'
                      : portalRole === 'doctor'
                      ? 'via-emerald-400/80'
                      : 'via-cyan-400/80'
                  } to-transparent`}
                />
                {/* Soft inner ambient glow */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-44 rounded-full blur-3xl opacity-25 ${
                    portalRole === 'admin'
                      ? 'bg-purple-500'
                      : portalRole === 'doctor'
                      ? 'bg-emerald-500'
                      : 'bg-cyan-400'
                  }`}
                />

                {/* Segmented Auth Switcher (Register brought into Login Page) */}
                <div className="relative max-w-xs mx-auto grid grid-cols-2 p-1 mb-6 bg-[#06122b]/90 rounded-2xl border border-cyan-500/25">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMessage(null);
                      setActiveCard('signin');
                    }}
                    className="py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 text-slate-300 hover:text-white whitespace-nowrap"
                  >
                    <LogIn size={14} />
                    <span>{t('Log In')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMessage(null);
                      setActiveCard('signup');
                    }}
                    className="py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md whitespace-nowrap"
                  >
                    <UserPlus size={14} />
                    <span>{t('Register')}</span>
                  </button>
                </div>

                {/* Centered Card Header: Icon above Title & Subtitle */}
                <div className="relative flex flex-col items-center text-center gap-2.5 mb-5">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border shadow-lg transition-colors ${
                    portalRole === 'admin'
                      ? 'bg-purple-950/60 border-purple-400/50 text-purple-300 shadow-[0_0_24px_rgba(168,85,247,0.35)]'
                      : portalRole === 'doctor'
                      ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.35)]'
                      : 'bg-cyan-950/50 border-cyan-400/50 text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.35)]'
                  }`}>
                    {portalRole === 'admin' ? (
                      <ShieldAlert size={25} strokeWidth={2.2} />
                    ) : portalRole === 'doctor' ? (
                      <Stethoscope size={25} strokeWidth={2.2} />
                    ) : (
                      <UserPlus size={25} strokeWidth={2.2} />
                    )}
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-white">
                      {t('Create Account')}
                    </h2>
                    <p className="text-xs sm:text-[13px] text-slate-300/90 max-w-sm mx-auto">
                      {portalRole === 'admin'
                        ? 'Super Administrator Security Format'
                        : portalRole === 'doctor'
                        ? 'Licensed Clinician Registration Format'
                        : 'Patient Health Identity Format'}
                    </p>
                  </div>
                </div>

                {/* Centered Role Identity Selector for the 3 Formats */}
                <div className="relative max-w-sm mx-auto flex items-center gap-1 p-1 rounded-2xl bg-[#051029]/90 border border-slate-700/60 my-4 text-xs">
                  <button
                    type="button"
                    onClick={() => setPortalRole('user')}
                    className={`flex-1 py-2 rounded-xl font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      portalRole === 'user' ? 'bg-cyan-400 text-slate-950 font-bold shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <User size={13} />
                    <span>{t('Patient')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalRole('doctor')}
                    className={`flex-1 py-2 rounded-xl font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      portalRole === 'doctor' ? 'bg-emerald-400 text-slate-950 font-bold shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Stethoscope size={13} />
                    <span>{t('Doctor')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalRole('admin')}
                    className={`flex-1 py-2 rounded-xl font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      portalRole === 'admin' ? 'bg-purple-400 text-slate-950 font-bold shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <ShieldAlert size={13} />
                    <span>{t('Admin')}</span>
                  </button>
                </div>

                {/* Centered Identity Format Informational Badge */}
                <div className={`relative p-3.5 rounded-2xl border mb-5 text-xs text-center ${
                  portalRole === 'admin'
                    ? 'bg-purple-950/35 border-purple-400/35 text-purple-200'
                    : portalRole === 'doctor'
                    ? 'bg-emerald-950/35 border-emerald-400/35 text-emerald-200'
                    : 'bg-cyan-950/35 border-cyan-400/35 text-cyan-200'
                }`}>
                  <div className="flex items-center justify-center gap-2 font-bold mb-1">
                    <ShieldCheck size={14} className="shrink-0" />
                    <span className="uppercase tracking-wider text-[11px]">
                      {portalRole === 'admin'
                        ? 'Format 3: Super Administrator'
                        : portalRole === 'doctor'
                        ? 'Format 2: Licensed Clinician'
                        : 'Format 1: User / Patient'}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-90 max-w-md mx-auto">
                    {portalRole === 'admin'
                      ? 'Requires Master Admin Security Authorization Key and a 6-digit confirmation PIN for root access.'
                      : portalRole === 'doctor'
                      ? 'Requires Uganda Medical Council (UMDPC) License ID and 6-digit Clinical Confirmation PIN for prescription signing.'
                      : 'Personal health profile with 6-digit Confirmation Security PIN for bedside telemetry locking.'}
                  </p>
                </div>

                {/* Sign Up Form */}
                <form onSubmit={handleSignUpSubmit} className="relative space-y-3.5 max-w-md mx-auto">
                  {/* Input: Full Name */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User size={16} />
                    </div>
                    <input
                      type="text"
                      required
                      value={signupFullName}
                      onChange={(e) => setSignupFullName(e.target.value)}
                      placeholder={portalRole === 'doctor' ? 'Full Name & Title (e.g. Dr. Sarah Namubiru)' : t('Full name')}
                      className="w-full pl-10 pr-4 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition-all"
                    />
                  </div>

                  {/* Input: Email Address */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail size={16} />
                    </div>
                    <input
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder={portalRole === 'admin' ? 'Official Admin Email (receives 2FA code)' : portalRole === 'doctor' ? 'Official Medical Email (receives 2FA code)' : t('Email address')}
                      className="w-full pl-10 pr-4 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition-all"
                    />
                  </div>

                  {/* Input: Phone Number */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Phone size={16} />
                    </div>
                    <input
                      type="tel"
                      value={signupPhone}
                      onChange={(e) => setSignupPhone(e.target.value)}
                      placeholder={t('Phone number (e.g. +256 7XX XXX XXX)')}
                      className="w-full pl-10 pr-4 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition-all"
                    />
                  </div>

                  {/* DOCTOR SPECIFIC FIELDS */}
                  {portalRole === 'doctor' && (
                    <>
                      {/* Clinician License ID */}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-emerald-400">
                          <Stethoscope size={16} />
                        </div>
                        <input
                          type="text"
                          required
                          value={signupLicenseId}
                          onChange={(e) => setSignupLicenseId(e.target.value)}
                          placeholder="Medical Council License ID (e.g. UMDPC-MD-12345)"
                          className="w-full pl-10 pr-4 py-2.5 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-xs text-white placeholder-emerald-200/50 focus:outline-none focus:border-emerald-400 font-mono"
                        />
                      </div>

                      {/* Hospital / Facility */}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-emerald-400">
                          <Activity size={16} />
                        </div>
                        <input
                          type="text"
                          value={doctorFacility}
                          onChange={(e) => setDoctorFacility(e.target.value)}
                          placeholder="Hospital Affiliation (e.g. Mulago Hospital)"
                          className="w-full pl-10 pr-4 py-2.5 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-xs text-white placeholder-emerald-200/50 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      {/* Specialty */}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-emerald-400">
                          <Sliders size={16} />
                        </div>
                        <input
                          type="text"
                          value={doctorSpecialty}
                          onChange={(e) => setDoctorSpecialty(e.target.value)}
                          placeholder="Specialty (e.g. Emergency Medicine, Pediatrics)"
                          className="w-full pl-10 pr-4 py-2.5 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-xs text-white placeholder-emerald-200/50 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      {/* 6-Digit Clinical Confirmation Security PIN */}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-emerald-400">
                          <KeyRound size={16} />
                        </div>
                        <input
                          type={showDoctorClinicalPin ? 'text' : 'password'}
                          required
                          maxLength={6}
                          inputMode="numeric"
                          value={doctorClinicalPin}
                          onChange={(e) => setDoctorClinicalPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="6-Digit Clinical Confirmation PIN (e.g. 849201)"
                          className="w-full pl-10 pr-10 py-2.5 bg-emerald-950/40 border border-emerald-500/60 rounded-xl text-xs text-white placeholder-emerald-200/50 focus:outline-none focus:border-emerald-400 font-mono tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={() => setShowDoctorClinicalPin(!showDoctorClinicalPin)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          {showDoctorClinicalPin ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <p className="text-[10px] text-emerald-300/80 -mt-2 pl-2">
                        Used to authorize digital prescription signing & clinical charts.
                      </p>
                    </>
                  )}

                  {/* ADMIN SPECIFIC FIELDS */}
                  {portalRole === 'admin' && (
                    <>
                      {/* Master Admin Security Authorization Passkey */}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
                          <ShieldAlert size={16} />
                        </div>
                        <input
                          type={showAdminSignupMasterKey ? 'text' : 'password'}
                          required
                          value={adminSignupMasterKey}
                          onChange={(e) => setAdminSignupMasterKey(e.target.value)}
                          placeholder="Enter Master Admin Authorization Key"
                          className="w-full pl-10 pr-10 py-2.5 bg-purple-950/40 border border-purple-500/60 rounded-xl text-xs text-white placeholder-purple-200/50 focus:outline-none focus:border-purple-400 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminSignupMasterKey(!showAdminSignupMasterKey)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-purple-300 transition-colors cursor-pointer"
                        >
                          {showAdminSignupMasterKey ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>

                      {/* 6-Digit Admin Confirmation Security PIN */}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
                          <KeyRound size={16} />
                        </div>
                        <input
                          type={showAdminSignupPin ? 'text' : 'password'}
                          required
                          maxLength={6}
                          inputMode="numeric"
                          value={adminSignupPin}
                          onChange={(e) => setAdminSignupPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="6-Digit Admin Security PIN (e.g. 918273)"
                          className="w-full pl-10 pr-10 py-2.5 bg-purple-950/40 border border-purple-500/60 rounded-xl text-xs text-white placeholder-purple-200/50 focus:outline-none focus:border-purple-400 font-mono tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminSignupPin(!showAdminSignupPin)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-purple-300 transition-colors cursor-pointer"
                        >
                          {showAdminSignupPin ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <p className="text-[10px] text-purple-300/80 -mt-2 pl-2">
                        Used for root console confirmations, bed capacity overrides & security revocations.
                      </p>
                    </>
                  )}

                  {/* PATIENT SPECIFIC FIELDS */}
                  {portalRole === 'user' && (
                    <>
                      {/* 6-Digit Confirmation Security PIN */}
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-cyan-400">
                          <KeyRound size={16} />
                        </div>
                        <input
                          type={showPatientSecurityPin ? 'text' : 'password'}
                          required
                          maxLength={6}
                          inputMode="numeric"
                          value={patientSecurityPin}
                          onChange={(e) => setPatientSecurityPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="6-Digit Security PIN (avoid 123456 or repeats)"
                          className="w-full pl-10 pr-10 py-2.5 bg-cyan-950/30 border border-cyan-500/50 rounded-xl text-xs text-white placeholder-cyan-200/50 focus:outline-none focus:border-cyan-400 font-mono tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPatientSecurityPin(!showPatientSecurityPin)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                        >
                          {showPatientSecurityPin ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <p className="text-[10px] text-cyan-300/80 -mt-2 pl-2">
                        {patientSecurityPin.length === 6 && isWeakSecurityPin(patientSecurityPin)
                          ? 'PIN is too predictable — pick a non-sequential, non-repeating 6-digit PIN.'
                          : 'Required to protect telemetry & medical records.'}
                      </p>

                      {/* Collapsible Optional Location & Emergency Mentor */}
                      <button
                        type="button"
                        onClick={() => setShowOptionalPatientFields((prev) => !prev)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#061533]/50 border border-cyan-600/20 text-[11px] font-semibold text-cyan-200/90 hover:border-cyan-400/50 transition-colors cursor-pointer"
                      >
                        <span>
                          {showOptionalPatientFields
                            ? 'Hide optional location & emergency mentor'
                            : '+ Add optional location & emergency mentor'}
                        </span>
                        <ChevronDown
                          size={14}
                          className={`transition-transform ${showOptionalPatientFields ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {showOptionalPatientFields && (
                        <div className="space-y-2.5 pt-0.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={signupAddress}
                              onChange={(e) => setSignupAddress(e.target.value)}
                              placeholder="City / District"
                              className="w-full px-3.5 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                            />
                            <input
                              type="text"
                              value={signupMentorName}
                              onChange={(e) => setSignupMentorName(e.target.value)}
                              placeholder="Emergency Mentor Name"
                              className="w-full px-3.5 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                            />
                          </div>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-cyan-400">
                              <Phone size={15} />
                            </div>
                            <input
                              type="tel"
                              value={signupMentorPhone}
                              onChange={(e) => setSignupMentorPhone(e.target.value)}
                              placeholder="Emergency Mentor Phone"
                              className="w-full pl-10 pr-4 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Input: Password */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock size={16} />
                    </div>
                    <input
                      type={showSignupPassword ? 'text' : 'password'}
                      required
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder={t('Password')}
                      className="w-full pl-10 pr-10 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPassword(!showSignupPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                    >
                      {showSignupPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  {/* Live Strict Password Strength + One-Click Generator */}
                  <div className="p-2.5 rounded-xl bg-[#04112c]/70 border border-cyan-600/25">
                    <PasswordStrengthIndicator
                      password={signupPassword}
                      email={signupEmail}
                      fullName={signupFullName}
                      onGenerateStrong={() => {
                        const generated = generateStrongPassword(14);
                        setSignupPassword(generated);
                        setSignupConfirmPassword(generated);
                        setShowSignupPassword(true);
                        setSuccessMessage('Strong password generated — save it in your password manager before continuing.');
                      }}
                    />
                  </div>

                  {/* Input: Confirm Password */}
                  <div className="space-y-1">
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Lock size={16} />
                      </div>
                      <input
                        type={showSignupConfirmPassword ? 'text' : 'password'}
                        required
                        value={signupConfirmPassword}
                        onChange={(e) => setSignupConfirmPassword(e.target.value)}
                        placeholder={t('Confirm password')}
                        className="w-full pl-10 pr-10 py-2.5 bg-[#061533]/80 border border-cyan-600/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupConfirmPassword(!showSignupConfirmPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                      >
                        {showSignupConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {signupConfirmPassword && (
                      <p
                        className={`text-[10px] pl-2 font-semibold ${
                          signupPassword === signupConfirmPassword ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {signupPassword === signupConfirmPassword ? 'Passwords match' : 'Passwords do not match yet'}
                      </p>
                    )}
                  </div>

                  {/* Silent Anti-Bot Honeypot */}
                  <input
                    type="text"
                    name="organization_website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    aria-hidden="true"
                    className="sr-only absolute -left-[9999px] w-px h-px opacity-0"
                  />

                  {/* Anti-Bot Human Shield Verification */}
                  <div className="p-3 rounded-xl bg-[#04112c]/90 border border-cyan-500/35 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-emerald-400" />
                        <span>{t('Anti-Bot Human Shield')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={loadRegistrationChallenge}
                        className="text-[10px] text-cyan-400 hover:underline cursor-pointer"
                      >
                        {t('New Challenge')}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-2 rounded-lg bg-cyan-950/70 border border-cyan-500/40 text-xs font-mono font-bold text-white shrink-0">
                        {regChallenge ? regChallenge.puzzleQuestion : 'Loading...'}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={puzzleAnswer}
                        onChange={(e) => setPuzzleAnswer(e.target.value)}
                        placeholder="Answer"
                        className="flex-1 px-3 py-2 bg-[#061533] border border-cyan-500/30 rounded-lg text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 font-mono"
                      />
                    </div>
                  </div>

                  {/* Primary Create Account Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm tracking-wide shadow-[0_0_22px_rgba(6,182,212,0.45)] hover:shadow-[0_0_28px_rgba(6,182,212,0.65)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 mt-2"
                  >
                    {isLoading ? (
                      <DoctorianLoader size={18} className="text-white" />
                    ) : (
                      <>
                        <UserPlus size={18} />
                        <span>
                          {portalRole === 'admin'
                            ? 'Register Administrator Account'
                            : portalRole === 'doctor'
                            ? 'Register Clinician Account'
                            : t('Create Account')}
                        </span>
                      </>
                    )}
                  </button>
                </form>

                {/* Continue without Account Button in Sign Up */}
                <div className="relative max-w-md mx-auto pt-3">
                  <button
                    type="button"
                    onClick={handleContinueWithoutAccount}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600/20 to-teal-600/20 hover:from-emerald-600/30 hover:to-teal-600/30 border border-emerald-500/40 text-emerald-300 font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Stethoscope size={15} className="text-emerald-400" />
                    <span>{t('Continue without Account (Guest Clinical Mode)')}</span>
                  </button>
                </div>

                {/* Card Footer: Switch to Sign In */}
                <div className="relative max-w-md mx-auto mt-5 pt-4 border-t border-cyan-500/15 text-center text-xs text-slate-400">
                  <span>{t('Already have an account?')} </span>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setActiveCard('signin');
                    }}
                    className="text-cyan-400 hover:text-cyan-300 font-bold hover:underline transition-colors cursor-pointer"
                  >
                    {t('Sign In')}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* VIEW D: TWO-WAY VERIFICATION SCREEN (2FA EMAIL CODE + ADMIN ALERT NOTICE) */}
          {activeCard === 'two_way_verification' && (
            <motion.div
              key="two-way-verification-view"
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="max-w-md mx-auto w-full"
            >
              <div className="rounded-3xl bg-[#071530]/92 backdrop-blur-2xl border border-cyan-400/30 shadow-[0_24px_64px_-16px_rgba(2,6,23,0.82),0_0_36px_-10px_rgba(34,211,238,0.2)] p-6 sm:p-8 relative">
                {/* Header Icon & Title */}
                <div className="text-center mb-6">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/10 border-2 border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_25px_rgba(6,182,212,0.4)] mb-4">
                    <ShieldCheck size={34} strokeWidth={2.4} />
                  </div>
                  <span className="inline-block px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-cyan-950/70 text-cyan-300 border border-cyan-500/40 mb-2">
                    Two-Way Security Protocol
                  </span>
                  <h2 className="text-2xl font-black text-white tracking-tight">Two-Way Verification</h2>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                    {twoWayChallenge?.activeTrustedDevicesCount && twoWayChallenge.activeTrustedDevicesCount > 0 ? (
                      <>
                        Security alert pushed to <strong className="text-emerald-300">{twoWayChallenge.activeTrustedDevicesCount} active device(s)</strong> for <strong className="text-cyan-300 font-mono">{twoWayChallenge?.email}</strong>. Tap Approve there or enter the 6-digit code below.
                      </>
                    ) : (
                      <>
                        We dispatched a 6-digit verification code to <br />
                        <strong className="text-cyan-300 font-mono">{twoWayChallenge?.email}</strong>
                      </>
                    )}
                  </p>
                </div>

                {/* Cross-Device Security Status Notice */}
                <div className="mb-5 p-3.5 rounded-xl bg-blue-950/40 border border-cyan-500/50 flex items-start gap-3">
                  <Mail size={18} className="text-cyan-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-200 leading-snug">
                    <p className="font-bold text-cyan-300 mb-0.5">Live Security Alert Active</p>
                    <p className="text-[11px] text-slate-300">
                      This session automatically unlocks if approved on your signed-in device, or is blocked immediately if denied.
                    </p>
                  </div>
                </div>

                {/* Verification Code Form */}
                <form onSubmit={handleTwoWayVerificationSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-2 text-center uppercase tracking-wider">
                      Enter 6-Digit Email Code
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        autoFocus
                        required
                        value={twoWayCodeInput}
                        onChange={(e) => setTwoWayCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="••••••"
                        className="w-full text-center py-3.5 px-4 bg-[#030d22] border-2 border-cyan-500 rounded-xl text-3xl font-mono font-black text-cyan-300 placeholder-slate-600 tracking-[0.5em] focus:outline-none focus:ring-4 focus:ring-cyan-500/30 transition-all shadow-inner"
                      />
                    </div>
                  </div>

                  {/* Dev / Preview Code Helper Button */}
                  {twoWayChallenge?.previewCode && (
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => setTwoWayCodeInput(twoWayChallenge.previewCode!)}
                        className="text-[11px] font-mono px-3 py-1 rounded-lg bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900/60 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles size={12} className="text-cyan-400" />
                        <span>Quick-Fill Code: <strong>{twoWayChallenge.previewCode}</strong></span>
                      </button>
                    </div>
                  )}

                  {/* Submit 2FA Button */}
                  <button
                    type="submit"
                    disabled={isVerifying2FA || twoWayCodeInput.trim().length !== 6}
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm tracking-wide shadow-[0_0_25px_rgba(6,182,212,0.45)] hover:shadow-[0_0_32px_rgba(6,182,212,0.65)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 mt-2"
                  >
                    {isVerifying2FA ? (
                      <DoctorianLoader size={18} className="text-white" />
                    ) : (
                      <>
                        <ShieldCheck size={18} />
                        <span>Verify & Establish Session</span>
                      </>
                    )}
                  </button>

                  {twoWayChallenge?.email && (
                    <button
                      type="button"
                      disabled={isSendingMagicLink}
                      onClick={() => handleSendMagicLink(twoWayChallenge.email, 'login')}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/15 border border-emerald-400/35 hover:bg-emerald-500/25 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Mail size={14} />
                      <span>{isSendingMagicLink ? 'Sending Gmail link...' : 'Send One-Click Gmail Sign-In Link'}</span>
                    </button>
                  )}

                  {twoWayChallenge?.previewVerifyLink && (
                    <a
                      href={twoWayChallenge.previewVerifyLink}
                      className="w-full py-2 px-3 rounded-xl bg-cyan-500/10 border border-cyan-400/30 hover:bg-cyan-500/20 text-cyan-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 size={13} />
                      <span>Open Preview Verification Link (Auto-Login)</span>
                    </a>
                  )}
                </form>

                {/* Resend & Back Actions */}
                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setTwoWayChallenge(null);
                      setActiveCard('signin');
                    }}
                    className="text-slate-400 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Cancel & Sign In</span>
                  </button>

                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isLoading}
                    onClick={handleResendTwoWayCode}
                    className="text-cyan-400 hover:text-cyan-300 font-semibold disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ========================================================================= */}
      {/* BOTTOM SECTION (Artistic Neon Text & 4 Feature Badges)                   */}
      {/* ========================================================================= */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2 pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          {/* Bottom Left Artistic Neon Text */}
          <div className="relative self-start md:self-auto pl-2">
            <span
              className="font-['Caveat',cursive] text-2xl lg:text-3xl text-cyan-300 drop-shadow-[0_0_14px_rgba(6,182,212,0.9)] tracking-wider block transform -rotate-6 select-none"
              style={{ textShadow: '0 0 10px #06b6d4, 0 0 20px #0ea5e9, 0 0 35px #0284c7' }}
            >
              Better <br /> Health with <br /> AI
            </span>
            <div className="w-16 h-1 bg-gradient-to-r from-cyan-400 to-transparent rounded-full mt-1 ml-1" />
          </div>

          {/* 4 Feature Badges in Horizontal Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 flex-1 max-w-4xl mx-auto md:mr-0">
            {/* Feature 1: AI Diagnosis */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#04112c]/80 border border-cyan-500/25 backdrop-blur-md shadow-[0_0_15px_rgba(3,105,161,0.2)]">
              <div className="w-10 h-10 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shrink-0 shadow-[0_0_10px_rgba(6,182,212,0.4)]">
                <Brain size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">AI Diagnosis</p>
                <p className="text-[10px] text-cyan-300/80 truncate">Fast & Accurate</p>
              </div>
            </div>

            {/* Feature 2: Personalized Care */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#04112c]/80 border border-cyan-500/25 backdrop-blur-md shadow-[0_0_15px_rgba(3,105,161,0.2)]">
              <div className="w-10 h-10 rounded-full bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-400 shrink-0 shadow-[0_0_10px_rgba(59,130,246,0.4)]">
                <ShieldCheck size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">Personalized Care</p>
                <p className="text-[10px] text-cyan-300/80 truncate">Tailored to You</p>
              </div>
            </div>

            {/* Feature 3: Health Monitoring */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#04112c]/80 border border-cyan-500/25 backdrop-blur-md shadow-[0_0_15px_rgba(3,105,161,0.2)]">
              <div className="w-10 h-10 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shrink-0 shadow-[0_0_10px_rgba(6,182,212,0.4)]">
                <Heart size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">Health Monitoring</p>
                <p className="text-[10px] text-cyan-300/80 truncate">Track Your Progress</p>
              </div>
            </div>

            {/* Feature 4: Secure & Private */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#04112c]/80 border border-cyan-500/25 backdrop-blur-md shadow-[0_0_15px_rgba(3,105,161,0.2)]">
              <div className="w-10 h-10 rounded-full bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-400 shrink-0 shadow-[0_0_10px_rgba(99,102,241,0.4)]">
                <Lock size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">Secure & Private</p>
                <p className="text-[10px] text-cyan-300/80 truncate">Your Data, Your Control</p>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* ONE-TIME SIGNUP EMERGENCY BACKUP RECOVERY KEYS MODAL                      */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {signupRecoveryCodes && pendingSignedUpUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md my-auto bg-[#030d24] border border-cyan-500/40 rounded-3xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Save Emergency Backup Keys</h3>
                  <p className="text-xs text-slate-400">Shown once — use any key to recover locked accounts</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 leading-relaxed">
                Each key is hashed on the server and works <strong>once</strong> if you ever lose your phone or passkey device.
              </div>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-[#061533] border border-cyan-500/30 font-mono text-xs font-bold text-cyan-300">
                {signupRecoveryCodes.map((code, idx) => (
                  <div key={code} className="px-2.5 py-1.5 rounded-lg bg-[#040d21] border border-slate-800 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">{idx + 1}.</span>
                    <span>{code}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(signupRecoveryCodes.join('\n')).catch(() => {});
                    setCopiedSignupCodes(true);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#061533] border border-cyan-500/30 hover:border-cyan-400 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedSignupCodes ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copiedSignupCodes ? 'Copied' : 'Copy Keys'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([
                      `Doctorian Medical AI — Emergency Backup Recovery Keys\nAccount: ${pendingSignedUpUser.email}\nGenerated: ${new Date().toISOString()}\n\n${signupRecoveryCodes.join('\n')}\n`
                    ], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'doctorian-backup-keys.txt';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#061533] border border-cyan-500/30 hover:border-cyan-400 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download .TXT</span>
                </button>
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={ackRecoverySaved}
                  onChange={(e) => setAckRecoverySaved(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-cyan-500 cursor-pointer"
                />
                <span>I have securely stored these 8 single-use recovery keys offline.</span>
              </label>

              <button
                type="button"
                disabled={!ackRecoverySaved}
                onClick={() => {
                  const finishedUser = pendingSignedUpUser;
                  setSignupRecoveryCodes(null);
                  setPendingSignedUpUser(null);
                  setActiveCard('none');
                  onSuccess(finishedUser, true);
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 font-bold text-sm text-white hover:from-cyan-400 hover:to-blue-500 transition-all cursor-pointer disabled:opacity-50"
              >
                Enter Doctorian Workstation
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* STRONG MULTI-FACTOR ACCOUNT RECOVERY MODAL                                */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {showForgotModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md my-auto bg-[#030d24] border border-cyan-500/40 rounded-3xl p-6 shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotStep('request');
                  setRecoveryModalError(null);
                  setRecoveryModalSuccess(null);
                  setForgotPreviewCode(null);
                }}
                className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-400">
                  <KeyRound size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Account Recovery</h3>
                  <p className="text-xs text-slate-400">Email / Recovery Gmail, SMS OTP, Backup Key, or Admin Escalation</p>
                </div>
              </div>

              {recoveryModalError && (
                <div className="mb-3 p-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-400" />
                  <span>{recoveryModalError}</span>
                </div>
              )}

              {recoveryModalSuccess && (
                <div className="mb-3 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2">
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
                  <span>{recoveryModalSuccess}</span>
                </div>
              )}

              {forgotStep === 'request' && (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <p className="text-xs text-slate-300">
                    Enter your registered email, recovery Gmail, or phone number and select how you want to verify your identity.
                  </p>
                  <input
                    type="text"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Registered email, backup Gmail, or phone"
                    className="w-full px-4 py-3 bg-[#061533] border border-cyan-500/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRecoveryChannel('sms')}
                      className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                        recoveryChannel === 'sms'
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-[#061533] border-slate-700 text-slate-400'
                      }`}
                    >
                      <MessageSquare size={14} />
                      <span>Registered SMS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecoveryChannel('email')}
                      className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                        recoveryChannel === 'email'
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-[#061533] border-slate-700 text-slate-400'
                      }`}
                    >
                      <ShieldCheck size={14} />
                      <span>Email / Backup Gmail</span>
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 font-bold text-sm text-white hover:from-cyan-400 hover:to-blue-500 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isLoading ? <DoctorianLoader size={16} className="text-white" /> : 'Send Gmail Verification Link & Code'}
                  </button>
                  <button
                    type="button"
                    disabled={isSendingMagicLink || !forgotEmail.trim()}
                    onClick={() => handleSendMagicLink(forgotEmail, 'recovery')}
                    className="w-full py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 hover:bg-emerald-500/25 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Mail size={14} />
                    <span>{isSendingMagicLink ? 'Sending link...' : 'Email One-Click Sign-In Link Only'}</span>
                  </button>
                  {forgotPreviewVerifyLink && (
                    <a
                      href={forgotPreviewVerifyLink}
                      className="w-full py-2 px-3 rounded-xl bg-cyan-500/10 border border-cyan-400/30 hover:bg-cyan-500/20 text-cyan-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 size={13} />
                      <span>Open Preview Recovery Link (Auto-Login)</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryVerifyMode('backup_code');
                      setRecoveryModalError(null);
                      setRecoveryModalSuccess(null);
                      setForgotStep('verify');
                    }}
                    className="w-full text-center text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
                  >
                    Verify directly with a Backup Recovery Key (XXXX-XXXX) →
                  </button>
                </form>
              )}

              {forgotStep === 'verify' && (
                <form onSubmit={handleVerifyCodeSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 p-1 rounded-xl bg-[#061533] border border-cyan-500/25">
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryVerifyMode('otp');
                        setRecoveryModalError(null);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        recoveryVerifyMode === 'otp' ? 'bg-cyan-500/30 text-white' : 'text-slate-400'
                      }`}
                    >
                      6-Digit OTP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryVerifyMode('backup_code');
                        setRecoveryModalError(null);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        recoveryVerifyMode === 'backup_code' ? 'bg-cyan-500/30 text-white' : 'text-slate-400'
                      }`}
                    >
                      Backup Key
                    </button>
                  </div>

                  {!forgotEmail.trim() && (
                    <input
                      type="text"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="Registered email, backup Gmail, or phone"
                      className="w-full px-4 py-2.5 bg-[#061533] border border-cyan-500/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                  )}

                  <p className="text-xs text-slate-300">
                    {recoveryVerifyMode === 'otp'
                      ? `Enter your 6-digit recovery code for ${forgotEmail || 'your account'}${maskedPhoneNotice ? ` (SMS: ${maskedPhoneNotice})` : ''}.`
                      : `Enter one single-use Emergency Backup Key (XXXX-XXXX) for ${forgotEmail || 'your account'}.`}
                  </p>

                  {recoveryVerifyMode === 'otp' && forgotPreviewCode && (
                    <div className="px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-xs text-cyan-200 flex items-center justify-between">
                      <span>Development OTP Preview:</span>
                      <span className="font-mono font-bold tracking-widest text-white">{forgotPreviewCode}</span>
                    </div>
                  )}

                  {forgotPreviewVerifyLink && (
                    <a
                      href={forgotPreviewVerifyLink}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 hover:bg-emerald-500/25 text-emerald-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 size={13} />
                      <span>Tap Preview Gmail Link to Sign In Automatically</span>
                    </a>
                  )}

                  {recoveryVerifyMode === 'otp' ? (
                    <input
                      type="text"
                      required
                      disabled={recoveryLockedOut}
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full text-center tracking-widest text-lg font-mono px-4 py-3 bg-[#061533] border border-cyan-500/30 rounded-xl text-white focus:outline-none focus:border-cyan-400"
                    />
                  ) : (
                    <input
                      type="text"
                      required
                      value={backupKeyInput}
                      onChange={(e) => setBackupKeyInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))}
                      placeholder="4821-9304"
                      className="w-full text-center tracking-widest text-lg font-mono px-4 py-3 bg-[#061533] border border-cyan-500/30 rounded-xl text-white focus:outline-none focus:border-cyan-400"
                    />
                  )}

                  <button
                    type="submit"
                    disabled={isLoading || (recoveryVerifyMode === 'otp' && recoveryLockedOut)}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 font-bold text-sm text-white hover:from-cyan-400 hover:to-blue-500 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isLoading ? <DoctorianLoader size={16} className="text-white" /> : 'Verify Identity'}
                  </button>

                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!forgotEmail.trim()) {
                          setRecoveryModalError('Enter your account email or phone first to escalate recovery.');
                          return;
                        }
                        setIsLoading(true);
                        setRecoveryModalError(null);
                        setRecoveryModalSuccess(null);
                        try {
                          const r = await api.auth.escalateAdminRecovery(forgotEmail.trim(), 'Lost OTP / Device access escalation');
                          setRecoveryModalSuccess(r.message || 'Recovery escalation sent to administrator.');
                        } catch (err: any) {
                          setRecoveryModalError(err?.message || 'Escalation failed.');
                        } finally {
                          setIsLoading(false);
                        }
                      }}
                      className="text-amber-300 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldAlert size={13} />
                      <span>Escalate to Admin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryModalError(null);
                        setRecoveryModalSuccess(null);
                        setForgotPreviewCode(null);
                        setForgotStep('request');
                      }}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      Re-issue Code
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'reset' && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                  <p className="text-xs text-slate-300">
                    Choose a strong password you have not used before. Active sessions on other devices will be revoked.
                  </p>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Strong new password (8+ chars, A-Z, 0-9, !@#)"
                    className="w-full px-4 py-3 bg-[#061533] border border-cyan-500/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                  <PasswordStrengthIndicator password={newPassword} />
                  <input
                    type="password"
                    required
                    value={newPasswordConfirm}
                    onChange={(e) => setNewPasswordConfirm(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full px-4 py-3 bg-[#061533] border border-cyan-500/30 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 font-bold text-sm text-white hover:from-cyan-400 hover:to-blue-500 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isLoading ? <DoctorianLoader size={16} className="text-white" /> : 'Update Password & Revoke Old Sessions'}
                  </button>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Operations Settings Modal */}
      <AppOperationsSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
      </div>
    </div>
  );
};

export default ModernAuthPage;
