from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    experience_level: str = Field(default="fresher", max_length=40)
    target_role: str = Field(default="", max_length=100)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_token: str = Field(..., min_length=6, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    phone: str = Field(default="", max_length=40)
    location: str = Field(default="", max_length=100)
    target_role: str = Field(default="", max_length=100)
    experience_level: str = Field(default="fresher", max_length=40)
    bio: str = Field(default="", max_length=500)
    linkedin: str = Field(default="", max_length=255)
    github: str = Field(default="", max_length=255)
    portfolio: str = Field(default="", max_length=255)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class UserSettingsUpdateRequest(BaseModel):
    default_template: str = Field(default="modern-professional", max_length=60)
    preferred_ai_tone: str = Field(default="concise-impact", max_length=60)
    email_notifications: bool = True
