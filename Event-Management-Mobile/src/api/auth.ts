import { ApiError, apiRequest } from "./client";
import {
  clearTokens,
  getTokens,
  saveTokens,
  type SessionType,
} from "./tokenStorage.web";

export type AuthUser = {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role: string;
  is_verified: boolean;
  photo?: string | null;
  photo_url?: string | null;
  date_joined?: string;
};

export type LoginResponse = {
  access: string;
  refresh: string;
  user: AuthUser;
};

type LoginInput = {
  email: string;
  password: string;
};

type MessageResponse = {
  message: string;
};

type RegisterInput = {
  email: string;
  password: string;
  otp_token: string;
  full_name?: string;
  phone?: string;
};

type SendRegistrationOTPResponse = MessageResponse & {
  email: string;
  expires_in_seconds: number;
  resend_after_seconds: number;
};

type VerifyRegistrationOTPResponse = MessageResponse & {
  email: string;
  otp_token: string;
  otp_token_expires_at: string;
};

function isLoginResponse(value: unknown): value is LoginResponse {
  if (typeof value !== "object" || value === null) return false;

  const data = value as Record<string, unknown>;

  if (typeof data.user !== "object" || data.user === null) {
    return false;
  }

  const user = data.user as Record<string, unknown>;

  return (
    typeof data.access === "string" &&
    data.access.length > 0 &&
    typeof data.refresh === "string" &&
    data.refresh.length > 0 &&
    typeof user.id === "number" &&
    typeof user.email === "string" &&
    typeof user.role === "string"
  );
}

export async function login(
  input: LoginInput,
  sessionType: SessionType = "user",
): Promise<AuthUser> {
  const data = await apiRequest<unknown>("auth/login/", {
    method: "POST",
    body: {
      email: input.email.trim().toLowerCase(),
      password: input.password,
    },
  });

  if (!isLoginResponse(data)) {
    throw new Error("The login service returned an unexpected response.");
  }

  if (sessionType === "admin" && data.user.role !== "ADMIN") {
    throw new Error("An admin account is required.");
  }

  await saveTokens(
    {
      access: data.access,
      refresh: data.refresh,
    },
    sessionType,
  );

  return data.user;
}

export async function logout(
  sessionType: SessionType = "user",
): Promise<void> {
  const tokens = await getTokens(sessionType);

  if (!tokens) {
    await clearTokens(sessionType);
    return;
  }

  try {
    await apiRequest<MessageResponse>("auth/logout/", {
      method: "POST",
      session: sessionType,
      body: {
        refresh: tokens.refresh,
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) {
      throw error;
    }
  }

  await clearTokens(sessionType);
}

export function getCurrentUser(
  sessionType: SessionType = "user",
  signal?: AbortSignal,
): Promise<AuthUser> {
  return apiRequest<AuthUser>("auth/me/", {
    session: sessionType,
    signal,
  });
}

export function sendRegistrationOTP(
  email: string,
): Promise<SendRegistrationOTPResponse> {
  return apiRequest<SendRegistrationOTPResponse>(
    "auth/register/otp/send/",
    {
      method: "POST",
      body: {
        email: email.trim().toLowerCase(),
      },
    },
  );
}

export function verifyRegistrationOTP(
  email: string,
  otp: string,
): Promise<VerifyRegistrationOTPResponse> {
  return apiRequest<VerifyRegistrationOTPResponse>(
    "auth/register/otp/verify/",
    {
      method: "POST",
      body: {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      },
    },
  );
}

export function registerAccount(
  input: RegisterInput,
): Promise<AuthUser> {
  return apiRequest<AuthUser>("auth/register/", {
    method: "POST",
    body: {
      ...input,
      email: input.email.trim().toLowerCase(),
    },
  });
}

export function forgotPassword(
  email: string,
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>("auth/password/forgot/", {
    method: "POST",
    body: {
      email: email.trim().toLowerCase(),
    },
  });
}

export function resetPassword(input: {
  email: string;
  otp: string;
  new_password: string;
}): Promise<MessageResponse> {
  return apiRequest<MessageResponse>("auth/password/reset/", {
    method: "POST",
    body: {
      email: input.email.trim().toLowerCase(),
      otp: input.otp.trim(),
      new_password: input.new_password,
    },
  });
}

export function changePassword(
  oldPassword: string,
  newPassword: string,
  sessionType: SessionType = "user",
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>("auth/password/change/", {
    method: "POST",
    session: sessionType,
    body: {
      old_password: oldPassword,
      new_password: newPassword,
    },
  });
}