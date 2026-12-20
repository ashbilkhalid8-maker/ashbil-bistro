
from urllib.parse import urlencode
import os
from decimal import Decimal
from typing import Literal

import httpx
from dotenv import load_dotenv

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm

from sqlalchemy import text
from sqlalchemy.orm import Session, selectinload

from database import get_db, Base, engine
from models import Food, User, Order, OrderItem

from schemas import (
    AdminOrderResponse,
    FoodCreate,
    FoodResponse,
    OrderResponse,
    UserCreate,
    OrderCreate,
    OrderStatusUpdate
)

from security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token
)


# ==========================================
# 1. SAFEPAY CONFIGURATION
# ==========================================

load_dotenv()

SAFEPAY_PUBLIC_KEY = os.getenv("SAFEPAY_PUBLIC_KEY")
SAFEPAY_SECRET_KEY = os.getenv("SAFEPAY_SECRET_KEY")

SAFEPAY_BASE_URL = "https://sandbox.api.getsafepay.com"


# ==========================================
# 2. APP CONFIGURATION
# ==========================================

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)


# ==========================================
# 3. HOME AND DATABASE
# ==========================================

@app.get("/")
def home():
    return {"message": "Welcome to Ashbil Bistro"}


@app.get("/test-db")
def test_db(db: Session = Depends(get_db)):
    result = db.execute(text("SELECT version()"))
    version = result.scalar()

    return {"database_version": version}


# ==========================================
# 4. AUTHENTICATION
# ==========================================

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    payload = decode_access_token(token)

    if payload is None or not payload.get("sub"):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    try:
        user_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid token"
        )

    user = db.query(User).filter(User.id == user_id).first()

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid token"
        )

    return user


def get_current_admin(
    user: User = Depends(get_current_user)
):
    if not user.is_admin:
        raise HTTPException(
            status_code=403,
            detail="Admin privileges required"
        )

    return user


# ==========================================
# 5. FOOD ENDPOINTS
# ==========================================

@app.get("/foods")
def get_foods(db: Session = Depends(get_db)):
    foods = db.query(Food).all()
    return foods


@app.get("/foods/{food_id}", response_model=FoodResponse)
def get_food(
    food_id: int,
    db: Session = Depends(get_db)
):
    food = db.query(Food).filter(
        Food.id == food_id
    ).first()

    if food is None:
        raise HTTPException(
            status_code=404,
            detail="Food not found"
        )

    return food


@app.post("/foods")
def create_food(
    food: FoodCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    new_food = Food(
        name=food.name,
        price=food.price,
        available=food.available
    )

    db.add(new_food)
    db.commit()
    db.refresh(new_food)

    return new_food


@app.put("/foods/{food_id}", response_model=FoodResponse)
def update_food(
    food_id: int,
    food_data: FoodCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    food = db.query(Food).filter(
        Food.id == food_id
    ).first()

    if food is None:
        raise HTTPException(
            status_code=404,
            detail="Food not found"
        )

    food.name = food_data.name
    food.price = food_data.price
    food.available = food_data.available

    db.commit()
    db.refresh(food)

    return food


@app.delete("/foods/{food_id}")
def delete_food(
    food_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    food = db.query(Food).filter(
        Food.id == food_id
    ).first()

    if food is None:
        raise HTTPException(
            status_code=404,
            detail="Food not found"
        )

    food.available = False

    db.commit()
    db.refresh(food)

    return {
        "message": "Food marked as unavailable successfully"
    }


# ==========================================
# 6. REGISTER AND LOGIN
# ==========================================

@app.post("/register")
def register_user(
    user_data: UserCreate,
    db: Session = Depends(get_db)
):
    existing_user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    hashed_password = hash_password(user_data.password)

    new_user = User(
        email=user_data.email,
        hashed_password=hashed_password
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "message": "User registered successfully",
        "user_id": new_user.id
    }


@app.post("/login")
def login_user(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(
        User.email == form_data.username
    ).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not verify_password(
        form_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    access_token = create_access_token(user.id)

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


# ==========================================
# 7. CREATE CUSTOMER ORDER
# ==========================================

@app.post("/orders")
def create_order(
    order_data: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total_price = Decimal("0.00")
    order_items = []

    for item in order_data.items:

        food = db.query(Food).filter(
            Food.id == item.food_id
        ).first()

        if food is None:
            raise HTTPException(
                status_code=404,
                detail=f"Food with ID {item.food_id} not found"
            )

        if not food.available:
            raise HTTPException(
                status_code=400,
                detail=f"{food.name} is unavailable"
            )

        item_total = food.price * item.quantity
        total_price += item_total

        order_items.append(
            OrderItem(
                food_id=food.id,
                quantity=item.quantity,
                price=food.price
            )
        )

    new_order = Order(
        user_id=current_user.id,
        total_price=total_price,
        status="pending"
    )

    db.add(new_order)
    db.flush()

    for item in order_items:
        item.order_id = new_order.id
        db.add(item)

    db.commit()
    db.refresh(new_order)

    return {
        "message": "Order placed successfully",
        "order_id": new_order.id,
        "customer_email": current_user.email,
        "total_price": new_order.total_price
    }


# ==========================================
# 8. CREATE SAFEPAY CHECKOUT
# ==========================================

@app.post("/orders/{order_id}/checkout")
def create_safepay_checkout(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.user_id == current_user.id
    ).first()

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.payment_status == "paid":
        raise HTTPException(
            status_code=400,
            detail="This order has already been paid"
        )

    if order.status == "cancelled":
        raise HTTPException(
            status_code=400,
            detail="This order has been cancelled"
        )

    if not SAFEPAY_PUBLIC_KEY or not SAFEPAY_SECRET_KEY:
        raise HTTPException(
            status_code=500,
            detail="Safepay credentials are missing"
        )

    amount_in_paisa = int(order.total_price * 100)

    headers = {
        "X-SFPY-MERCHANT-SECRET": SAFEPAY_SECRET_KEY,
        "Content-Type": "application/json"
    }

    try:
        # Create payment tracker
        tracker_response = httpx.post(
            f"{SAFEPAY_BASE_URL}/order/payments/v3/",
            headers=headers,
            json={
                "merchant_api_key": SAFEPAY_PUBLIC_KEY,
                "intent": "CYBERSOURCE",
                "mode": "payment",
                "entry_mode": "raw",
                "currency": "PKR",
                "amount": amount_in_paisa,
                "metadata": {
                    "order_id": str(order.id)
                },
                "include_fees": False
            },
            timeout=20
        )

        tracker_response.raise_for_status()

        tracker_data = tracker_response.json()
        tracker = tracker_data["data"]["tracker"]["token"]

        # Generate authentication token
        token_response = httpx.post(
            f"{SAFEPAY_BASE_URL}/client/passport/v1/token",
            headers=headers,
            timeout=20
        )

        token_response.raise_for_status()

        auth_token = token_response.json()["data"]

        # Save tracker in database
        order.safepay_tracker = tracker
        order.payment_method = "online"

        db.commit()
        db.refresh(order)

        # Build checkout URL
        params = {
            "tbt": auth_token,
            "tracker": tracker,
            "order_id": str(order.id),
            "environment": "sandbox",
            "source": "hosted",
            "redirect_url": "http://localhost:5173/payment/success",
            "cancel_url": "http://localhost:5173/payment/cancel"
        }

        checkout_url = (
            f"{SAFEPAY_BASE_URL}/embedded/?"
            f"{urlencode(params)}"
        )

        return {
            "message": "Safepay checkout created",
            "order_id": order.id,
            "checkout_url": checkout_url
        }

    except httpx.HTTPError:
        db.rollback()

        raise HTTPException(
            status_code=502,
            detail="Could not communicate with Safepay"
        )

    except (KeyError, ValueError, TypeError):
        db.rollback()

        raise HTTPException(
            status_code=502,
            detail="Unexpected response from Safepay"
        )


# ==========================================
# 9. VERIFY SAFEPAY PAYMENT
# ==========================================

@app.post("/orders/{order_id}/verify-payment")
def verify_safepay_payment(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.user_id == current_user.id
    ).first()

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.payment_status == "paid":
        return {
            "message": "Order is already paid",
            "order_id": order.id,
            "payment_status": "paid"
        }

    if not order.safepay_tracker:
        raise HTTPException(
            status_code=400,
            detail="No Safepay payment tracker found"
        )

    if not SAFEPAY_SECRET_KEY:
        raise HTTPException(
            status_code=500,
            detail="Safepay secret key is missing"
        )

    headers = {
        "X-SFPY-MERCHANT-SECRET": SAFEPAY_SECRET_KEY
    }

    try:
        response = httpx.get(
            f"{SAFEPAY_BASE_URL}/reporter/api/v1/payments/{order.safepay_tracker}",
            headers=headers,
            timeout=20
        )

        response.raise_for_status()

        payment_data = response.json()
        tracker_state = payment_data["data"]["state"]

        if tracker_state == "TRACKER_ENDED":

            order.payment_status = "paid"
            order.payment_reference = order.safepay_tracker

            db.commit()
            db.refresh(order)

            return {
                "message": "Payment verified successfully",
                "order_id": order.id,
                "payment_status": order.payment_status,
                "tracker_state": tracker_state
            }

        return {
            "message": "Payment is not completed yet",
            "order_id": order.id,
            "payment_status": order.payment_status,
            "tracker_state": tracker_state
        }

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Could not verify payment with Safepay"
        )

    except (KeyError, ValueError, TypeError):
        raise HTTPException(
            status_code=502,
            detail="Unexpected response from Safepay"
        )


# ==========================================
# 10. CUSTOMER ORDERS
# ==========================================

@app.get("/my-orders", response_model=list[OrderResponse])
def get_my_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    orders = db.query(Order).options(
        selectinload(Order.items)
    ).filter(
        Order.user_id == current_user.id
    ).all()

    result = []

    for order in orders:

        items = order.items

        food_ids = [item.food_id for item in items]

        foods = db.query(Food).filter(
            Food.id.in_(food_ids)
        ).all()

        food_lookup = {
            food.id: food for food in foods
        }

        food_details = []

        for item in items:

            food = food_lookup.get(item.food_id)

            if food is None:
                continue

            food_details.append({
                "food_name": food.name,
                "quantity": item.quantity,
                "price": item.price
            })

        result.append({
            "order_id": order.id,
            "total_price": order.total_price,
            "status": order.status,
            "items": food_details
        })

    return result


@app.get("/my-orders/{order_id}")
def get_order_details(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.user_id == current_user.id
    ).first()

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    items = db.query(OrderItem).filter(
        OrderItem.order_id == order.id
    ).all()

    food_ids = [item.food_id for item in items]

    foods = db.query(Food).filter(
        Food.id.in_(food_ids)
    ).all()

    food_lookup = {
        food.id: food for food in foods
    }

    result = []

    for item in items:

        food = food_lookup.get(item.food_id)

        if food is None:
            continue

        result.append({
            "food_name": food.name,
            "food_id": item.food_id,
            "quantity": item.quantity,
            "price": item.price
        })

    return {
        "order_id": order.id,
        "total_price": order.total_price,
        "status": order.status,
        "payment_status": order.payment_status,
        "items": result
    }


@app.patch("/my-orders/{order_id}/cancel")
def cancel_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.user_id == current_user.id
    ).first()

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.status != "pending":
        raise HTTPException(
            status_code=400,
            detail="Only pending orders can be cancelled"
        )

    if order.payment_status == "paid":
        raise HTTPException(
            status_code=400,
            detail="Paid orders cannot be cancelled through this endpoint"
        )

    order.status = "cancelled"

    db.commit()
    db.refresh(order)

    return {
        "message": "Order cancelled successfully",
        "order_id": order.id,
        "status": order.status
    }


# ==========================================
# 11. ADMIN ORDERS
# ==========================================

@app.get("/admin/orders", response_model=list[AdminOrderResponse])
def get_all_orders(
    status: Literal[
        "pending",
        "preparing",
        "completed",
        "cancelled"
    ] | None = None,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    query = db.query(Order, User).join(
        User,
        Order.user_id == User.id
    )

    if status is not None:
        query = query.filter(Order.status == status)

    orders = query.all()

    result = []

    for order, user in orders:

        items = db.query(OrderItem).filter(
            OrderItem.order_id == order.id
        ).all()

        food_ids = [item.food_id for item in items]

        foods = db.query(Food).filter(
            Food.id.in_(food_ids)
        ).all()

        food_lookup = {
            food.id: food for food in foods
        }

        food_details = []

        for item in items:

            food = food_lookup.get(item.food_id)

            if food is None:
                continue

            food_details.append({
                "food_name": food.name,
                "quantity": item.quantity,
                "price": item.price
            })

        result.append({
            "order_id": order.id,
            "customer_email": user.email,
            "total_price": order.total_price,
            "status": order.status,
            "items": food_details
        })

    return result


@app.put("/admin/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    status_data: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    order = db.query(Order).filter(
        Order.id == order_id
    ).first()

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    order.status = status_data.status

    db.commit()
    db.refresh(order)

    return {
        "message": "Order status updated",
        "order_id": order.id,
        "status": order.status
    }


# ==========================================
# 12. USER PROFILE
# ==========================================

@app.get("/users/me")
def get_my_profile(
    current_user: User = Depends(get_current_user)
):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "is_admin": current_user.is_admin
    }


# ==========================================
# 13. TEST RELATIONSHIP
# ==========================================

@app.get("/test-relationship")
def test_relationship(db: Session = Depends(get_db)):
    order = db.query(Order).first()

    if order is None:
        return {"message": "No orders found"}

    return {
        "order_id": order.id,
        "items": [
            {
                "food_id": item.food_id,
                "quantity": item.quantity
            }
            for item in order.items
        ]
    }
