from datetime import datetime
from decimal import Decimal
from datetime import timezone

from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_serializer, field_validator


class SignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Name must be at least 2 characters")
        return value

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        return value.lower()


class LoginRequest(BaseModel):
    # Plain str on purpose: a malformed address simply fails to match an account.
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    phone: str | None = None
    address: str | None = None
    apartment: str | None = None
    city: str | None = None
    region: str | None = None
    postal_code: str | None = None
    country: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, pattern=r"^[0-9]{10}$")
    address: str | None = Field(default=None, max_length=250)
    apartment: str | None = Field(default=None, max_length=250)
    city: str | None = Field(default=None, max_length=100)
    region: str | None = Field(default=None, max_length=100)
    postal_code: str | None = Field(default=None, pattern=r"^[0-9]{6}$")
    country: str | None = Field(default=None, max_length=100)

    @field_validator("full_name", "phone", "address", "apartment", "city", "region", "postal_code", "country")
    @classmethod
    def trim_profile_values(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ProductResponse(BaseModel):
    id: int
    name: str
    brand: str
    description: str
    price: Decimal
    category: str
    image_url: str | None
    stock_quantity: int

    model_config = ConfigDict(from_attributes=True)


class ProductPageResponse(BaseModel):
    items: list[ProductResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class ProductFacetsResponse(BaseModel):
    categories: list[str]
    min_price: Decimal | None
    max_price: Decimal | None


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    brand: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1)
    price: Decimal = Field(gt=0)
    category: str = Field(min_length=1, max_length=100)
    image_url: str | None = None
    stock_quantity: int = Field(ge=0)


class CartItemRequest(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0)


class CartItemUpdate(BaseModel):
    quantity: int = Field(gt=0)


class CartItemResponse(BaseModel):
    product: ProductResponse
    quantity: int

    model_config = ConfigDict(from_attributes=True)


class CartResponse(BaseModel):
    id: str
    status: str
    items: list[CartItemResponse]
    total: Decimal
    created_at: datetime


class CheckoutRequest(BaseModel):
    shipping_name: str = Field(min_length=2, max_length=150)
    shipping_address: str = Field(min_length=5, max_length=250)
    shipping_address_extra: str | None = Field(default=None, max_length=250)
    shipping_city: str = Field(min_length=2, max_length=100)
    shipping_region: str = Field(min_length=2, max_length=100)
    shipping_postal_code: str = Field(pattern=r"^[0-9]{6}$")
    shipping_country: str = Field(min_length=2, max_length=100)
    shipping_phone: str = Field(pattern=r"^[0-9]{10}$")
    payment_method: Literal["cash_on_delivery", "card"]

    @field_validator(
        "shipping_name",
        "shipping_address",
        "shipping_city",
        "shipping_region",
        "shipping_postal_code",
        "shipping_country",
        "shipping_phone",
    )
    @classmethod
    def trim_shipping_values(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Shipping details cannot be blank")
        return value

    @field_validator("shipping_address_extra")
    @classmethod
    def trim_optional_address(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class OrderItemResponse(BaseModel):
    product_id: int
    product_name: str
    unit_price: Decimal
    quantity: int

    model_config = ConfigDict(from_attributes=True)


class OrderStatusEvent(BaseModel):
    status: str
    at: datetime

    @field_serializer("at")
    def serialize_at_as_utc(self, value: datetime) -> str:
        return utc_timestamp(value)


def utc_timestamp(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    else:
        value = value.astimezone(timezone.utc)
    return value.isoformat().replace("+00:00", "Z")


class OrderResponse(BaseModel):
    id: str
    cart_id: str
    status: str
    status_updated_at: datetime | None
    status_history: list[OrderStatusEvent]
    total: Decimal
    shipping_name: str | None
    shipping_address: str | None
    shipping_address_extra: str | None
    shipping_city: str | None
    shipping_region: str | None
    shipping_postal_code: str | None
    shipping_country: str | None
    shipping_phone: str | None
    payment_method: str | None
    items: list[OrderItemResponse]
    created_at: datetime

    @field_serializer("created_at", "status_updated_at")
    def serialize_order_times_as_utc(self, value: datetime | None) -> str | None:
        return utc_timestamp(value) if value else None


class OrderTrackingResponse(BaseModel):
    id: str
    status: str
    status_updated_at: datetime | None
    status_history: list[OrderStatusEvent]
    total: Decimal
    items: list[OrderItemResponse]
    created_at: datetime

    @field_serializer("created_at", "status_updated_at")
    def serialize_tracking_times_as_utc(self, value: datetime | None) -> str | None:
        return utc_timestamp(value) if value else None
