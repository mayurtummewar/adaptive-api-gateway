import math
import os
from contextlib import asynccontextmanager
from decimal import Decimal
from typing import Literal

import jwt
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from database import engine, get_db, init_schema
from models import Cart, CartItem, Order, OrderItem, Product, User
from schemas import (
    AuthResponse,
    CartItemRequest,
    CartItemUpdate,
    CartResponse,
    LoginRequest,
    OrderResponse,
    ProductFacetsResponse,
    ProductPageResponse,
    ProductCreate,
    ProductResponse,
    SignupRequest,
    UserResponse,
)
from security import DUMMY_PASSWORD_HASH, decode_token, hash_password, issue_token, verify_password


SERVICE_ROLE = os.getenv("SERVICE_ROLE", "all")

SEED_PRODUCTS = (
    {
        "name": "Gateway Demo Jacket",
        "brand": "Gateway",
        "description": "A lightweight everyday jacket with a clean, versatile silhouette.",
        "price": Decimal("1299.00"),
        "category": "Clothing",
        "stock_quantity": 20,
        "image_url": "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80",
    },
    {
        "name": "Canvas Backpack",
        "brand": "Gateway",
        "description": "A durable canvas backpack with room for daily essentials.",
        "price": Decimal("899.00"),
        "category": "Bags",
        "stock_quantity": 30,
        "image_url": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
    },
    {
        "name": "Silhouette Seed",
        "brand": "Gateway",
        "description": "A small decorative keepsake designed to brighten a workspace.",
        "price": Decimal("1499.00"),
        "category": "Accessories",
        "stock_quantity": 10,
        "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
    },
    {
        "name": "Everyday Cotton T-Shirt",
        "brand": "Northstar",
        "description": "A soft cotton crew-neck shirt for everyday wear.",
        "price": Decimal("599.00"),
        "category": "Clothing",
        "stock_quantity": 45,
        "image_url": None,
    },
    {
        "name": "Merino Crew Sweater",
        "brand": "Northstar",
        "description": "A lightweight merino sweater with a classic crew neck.",
        "price": Decimal("1899.00"),
        "category": "Clothing",
        "stock_quantity": 18,
        "image_url": None,
    },
    {
        "name": "Lightweight Rain Jacket",
        "brand": "Trailworks",
        "description": "A packable shell for wet-weather commutes and walks.",
        "price": Decimal("2499.00"),
        "category": "Clothing",
        "stock_quantity": 12,
        "image_url": None,
    },
    {
        "name": "Minimal Tote Bag",
        "brand": "Carrywell",
        "description": "A reusable canvas tote with reinforced handles.",
        "price": Decimal("749.00"),
        "category": "Bags",
        "stock_quantity": 32,
        "image_url": None,
    },
    {
        "name": "Travel Organizer",
        "brand": "Carrywell",
        "description": "A compact zip organizer for small travel essentials.",
        "price": Decimal("499.00"),
        "category": "Bags",
        "stock_quantity": 27,
        "image_url": None,
    },
    {
        "name": "Insulated Water Bottle",
        "brand": "Daymark",
        "description": "A reusable steel bottle designed to keep drinks cool.",
        "price": Decimal("899.00"),
        "category": "Accessories",
        "stock_quantity": 38,
        "image_url": None,
    },
    {
        "name": "Wool Beanie",
        "brand": "Northstar",
        "description": "A rib-knit beanie made for cool-weather outings.",
        "price": Decimal("649.00"),
        "category": "Accessories",
        "stock_quantity": 21,
        "image_url": None,
    },
    {
        "name": "Leather Card Holder",
        "brand": "Carrywell",
        "description": "A slim wallet for cards and a few folded notes.",
        "price": Decimal("1199.00"),
        "category": "Accessories",
        "stock_quantity": 16,
        "image_url": None,
    },
    {
        "name": "Ceramic Coffee Mug",
        "brand": "Homefound",
        "description": "A sturdy glazed mug for coffee, tea, or cocoa.",
        "price": Decimal("399.00"),
        "category": "Home",
        "stock_quantity": 40,
        "image_url": None,
    },
    {
        "name": "Adjustable Desk Lamp",
        "brand": "Homefound",
        "description": "A compact desk lamp with an adjustable neck.",
        "price": Decimal("1599.00"),
        "category": "Home",
        "stock_quantity": 11,
        "image_url": None,
    },
    {
        "name": "Notebook Set",
        "brand": "Papertrail",
        "description": "A set of three ruled notebooks for notes and lists.",
        "price": Decimal("299.00"),
        "category": "Stationery",
        "stock_quantity": 60,
        "image_url": None,
    },
    {
        "name": "Wireless Mouse",
        "brand": "Daymark",
        "description": "A compact wireless mouse for home or office use.",
        "price": Decimal("1099.00"),
        "category": "Electronics",
        "stock_quantity": 24,
        "image_url": None,
    },
    {
        "name": "Over-Ear Headphones",
        "brand": "Daymark",
        "description": "Comfortable over-ear headphones for daily listening.",
        "price": Decimal("3299.00"),
        "category": "Electronics",
        "stock_quantity": 9,
        "image_url": None,
    },
    {
        "name": "Compact Umbrella",
        "brand": "Trailworks",
        "description": "A folding umbrella that fits in a day bag.",
        "price": Decimal("799.00"),
        "category": "Accessories",
        "stock_quantity": 19,
        "image_url": None,
    },
)


def seed_products(db: Session) -> None:
    existing_names = set(db.scalars(select(Product.name)))
    missing_products = [
        Product(**product)
        for product in SEED_PRODUCTS
        if product["name"] not in existing_names
    ]
    if missing_products:
        db.add_all(missing_products)
        db.commit()


def current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        payload = decode_token(authorization.removeprefix("Bearer "))
        user = db.get(User, int(payload["sub"]))
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        user = None
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


def cart_for_user(db: Session, user: User) -> Cart:
    cart = db.execute(
        select(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.product))
        .where(Cart.user_id == user.id, Cart.status == "open")
    ).unique().scalar_one_or_none()
    if cart is None:
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
        cart = db.execute(
            select(Cart)
            .options(joinedload(Cart.items).joinedload(CartItem.product))
            .where(Cart.id == cart.id)
        ).unique().scalar_one()
    return cart


def cart_total(cart: Cart) -> Decimal:
    return sum(
        (item.product.price * item.quantity for item in cart.items),
        Decimal("0.00"),
    )


def cart_response(cart: Cart) -> CartResponse:
    return CartResponse(
        id=cart.id,
        status=cart.status,
        items=cart.items,
        total=cart_total(cart),
        created_at=cart.created_at,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_schema()
    if SERVICE_ROLE in {"all", "catalog"}:
        with Session(engine) as db:
            seed_products(db)
    yield


app = FastAPI(title=f"E-commerce {SERVICE_ROLE} service", version="0.2.0", lifespan=lifespan)


@app.get("/")
def root():
    return {"service": SERVICE_ROLE, "status": "running"}


@app.get("/health")
def health():
    return {"status": "healthy", "service": SERVICE_ROLE}


if SERVICE_ROLE in {"all", "identity"}:

    @app.post("/auth/signup", response_model=AuthResponse, status_code=201)
    def signup(data: SignupRequest, db: Session = Depends(get_db)):
        user = User(
            email=data.email,
            full_name=data.full_name,
            password_hash=hash_password(data.password),
        )
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            # The unique index on users.email is the source of truth; checking
            # first would still let two simultaneous signups both pass.
            db.rollback()
            raise HTTPException(status_code=409, detail="An account with this email already exists")
        db.refresh(user)
        return AuthResponse(access_token=issue_token(user.id, user.email), user=user)

    @app.post("/auth/login", response_model=AuthResponse)
    def login(data: LoginRequest, db: Session = Depends(get_db)):
        user = db.scalar(select(User).where(User.email == data.email))
        # Always run one password verification so response time does not reveal
        # whether the email is registered.
        password_ok = verify_password(
            data.password, user.password_hash if user else DUMMY_PASSWORD_HASH
        )
        if user is None or not password_ok:
            raise HTTPException(status_code=401, detail="Email or password is incorrect")
        return AuthResponse(access_token=issue_token(user.id, user.email), user=user)

    @app.get("/auth/me", response_model=UserResponse)
    def me(user: User = Depends(current_user)):
        return user


if SERVICE_ROLE in {"all", "catalog"}:

    @app.get("/products", response_model=ProductPageResponse)
    def get_products(
        search: str | None = Query(default=None, max_length=100),
        category: str | None = Query(default=None, max_length=100),
        min_price: Decimal | None = Query(default=None, ge=0),
        max_price: Decimal | None = Query(default=None, ge=0),
        page: int = Query(default=1, ge=1),
        page_size: int = Query(default=12, ge=1, le=50),
        sort: Literal["featured", "price-asc", "price-desc"] = "featured",
        db: Session = Depends(get_db),
    ):
        if min_price is not None and max_price is not None and min_price > max_price:
            raise HTTPException(status_code=422, detail="min_price must not exceed max_price")

        filters = []
        if search and search.strip():
            escaped_search = (
                search.strip()
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_")
            )
            pattern = f"%{escaped_search}%"
            filters.append(or_(
                Product.name.ilike(pattern, escape="\\"),
                Product.brand.ilike(pattern, escape="\\"),
                Product.description.ilike(pattern, escape="\\"),
            ))
        if category and category.strip():
            filters.append(Product.category == category.strip())
        if min_price is not None:
            filters.append(Product.price >= min_price)
        if max_price is not None:
            filters.append(Product.price <= max_price)

        total = db.scalar(select(func.count(Product.id)).where(*filters)) or 0
        ordering = {
            "featured": (Product.id.asc(),),
            "price-asc": (Product.price.asc(), Product.id.asc()),
            "price-desc": (Product.price.desc(), Product.id.asc()),
        }[sort]
        items = db.scalars(
            select(Product)
            .where(*filters)
            .order_by(*ordering)
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        return ProductPageResponse(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=math.ceil(total / page_size),
        )

    @app.get("/products/facets", response_model=ProductFacetsResponse)
    def get_product_facets(db: Session = Depends(get_db)):
        categories = db.scalars(
            select(Product.category).distinct().order_by(Product.category)
        ).all()
        min_price, max_price = db.execute(
            select(func.min(Product.price), func.max(Product.price))
        ).one()
        return ProductFacetsResponse(
            categories=categories,
            min_price=min_price,
            max_price=max_price,
        )

    @app.get("/products/{product_id}", response_model=ProductResponse)
    def get_product(product_id: int, db: Session = Depends(get_db)):
        product = db.get(Product, product_id)
        if product is None:
            raise HTTPException(status_code=404, detail="Product not found")
        return product

    @app.post("/products", response_model=ProductResponse, status_code=201)
    def create_product(product_data: ProductCreate, db: Session = Depends(get_db)):
        product = Product(**product_data.model_dump())
        db.add(product)
        db.commit()
        db.refresh(product)
        return product


if SERVICE_ROLE in {"all", "commerce"}:

    @app.get("/cart", response_model=CartResponse)
    def get_my_cart(user: User = Depends(current_user), db: Session = Depends(get_db)):
        return cart_response(cart_for_user(db, user))

    @app.post("/cart/items", response_model=CartResponse)
    def add_item(
        data: CartItemRequest,
        user: User = Depends(current_user),
        db: Session = Depends(get_db),
    ):
        cart = cart_for_user(db, user)
        product = db.get(Product, data.product_id)
        if product is None:
            raise HTTPException(status_code=404, detail="Product not found")
        item = next((entry for entry in cart.items if entry.product_id == product.id), None)
        quantity = data.quantity + item.quantity if item else data.quantity
        if quantity > product.stock_quantity:
            raise HTTPException(status_code=409, detail="Insufficient product stock")
        if item:
            item.quantity = quantity
        else:
            cart.items.append(CartItem(product=product, quantity=quantity))
        db.commit()
        return cart_response(cart_for_user(db, user))

    @app.patch("/cart/items/{product_id}", response_model=CartResponse)
    def update_item(
        product_id: int,
        data: CartItemUpdate,
        user: User = Depends(current_user),
        db: Session = Depends(get_db),
    ):
        cart = cart_for_user(db, user)
        item = next((entry for entry in cart.items if entry.product_id == product_id), None)
        if item is None:
            raise HTTPException(status_code=404, detail="Cart item not found")
        if data.quantity > item.product.stock_quantity:
            raise HTTPException(status_code=409, detail="Insufficient product stock")
        item.quantity = data.quantity
        db.commit()
        return cart_response(cart_for_user(db, user))

    @app.delete("/cart/items/{product_id}", response_model=CartResponse)
    def remove_item(
        product_id: int,
        user: User = Depends(current_user),
        db: Session = Depends(get_db),
    ):
        cart = cart_for_user(db, user)
        item = next((entry for entry in cart.items if entry.product_id == product_id), None)
        if item is None:
            raise HTTPException(status_code=404, detail="Cart item not found")
        db.delete(item)
        db.commit()
        return cart_response(cart_for_user(db, user))

    @app.post("/orders", response_model=OrderResponse, status_code=201)
    def create_order(user: User = Depends(current_user), db: Session = Depends(get_db)):
        cart = cart_for_user(db, user)
        if not cart.items:
            raise HTTPException(status_code=409, detail="Cannot order an empty cart")
        for item in cart.items:
            if item.quantity > item.product.stock_quantity:
                raise HTTPException(status_code=409, detail=f"Insufficient stock for {item.product.name}")
        order = Order(user_id=user.id, cart_id=cart.id, total=cart_total(cart))
        order.items = [
            OrderItem(
                product_id=item.product.id,
                product_name=item.product.name,
                unit_price=item.product.price,
                quantity=item.quantity,
            )
            for item in cart.items
        ]
        for item in cart.items:
            item.product.stock_quantity -= item.quantity
        cart.status = "checked_out"
        db.add(order)
        db.commit()
        return db.execute(
            select(Order).options(joinedload(Order.items)).where(Order.id == order.id)
        ).unique().scalar_one()

    @app.get("/orders", response_model=list[OrderResponse])
    def get_orders(user: User = Depends(current_user), db: Session = Depends(get_db)):
        return db.scalars(
            select(Order)
            .options(joinedload(Order.items))
            .where(Order.user_id == user.id)
            .order_by(Order.created_at.desc())
        ).unique().all()
