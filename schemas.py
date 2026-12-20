from decimal import Decimal
from pydantic import BaseModel, ConfigDict,Field
from typing import Literal



class FoodCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    available: bool = True
class OrderStatusUpdate(BaseModel):
    status: Literal["pending", "preparing", "completed", "cancelled"]   
    
    
class FoodResponse(BaseModel):
    id: int
    name: str
    price: Decimal
    available: bool

    model_config = ConfigDict(from_attributes=True)  
    
    
    
    
class UserCreate(BaseModel):
    email: str
    password: str = Field(min_length=8)    
    
    
    
    
class UserLogin(BaseModel):
    email: str
    password: str 
    
    
    
    
class OrderItemCreate(BaseModel):
    food_id: int
    quantity: int = Field(gt=0)


class OrderCreate(BaseModel):
    items: list[OrderItemCreate]= Field(min_length=1)
    
    
    
class OrderItemResponse(BaseModel):
    food_name: str
    quantity: int
    price: Decimal
    
class OrderResponse(BaseModel):
    order_id: int
    total_price: Decimal
    status: str
    items: list[OrderItemResponse] 
    
    
    
    
class AdminOrderResponse(BaseModel):
    order_id: int
    customer_email: str
    total_price: Decimal
    status: str
    items: list[OrderItemResponse]     
    
    
    