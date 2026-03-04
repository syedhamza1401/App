from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import jwt
import bcrypt
import uvicorn

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# ==================== MODELS ====================

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "employee"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    created_at: datetime

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class CustomerInfo(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    address: Optional[str] = None

class OrderCreate(BaseModel):
    product_type: str
    custom_category_name: Optional[str] = None  # For "other" product type
    customer: CustomerInfo
    total_cost: Optional[float] = None
    advance_payment: Optional[float] = None
    deadline: Optional[datetime] = None
    notes: Optional[str] = None
    vendor_id: Optional[str] = None

class OrderUpdate(BaseModel):
    customer: Optional[CustomerInfo] = None
    current_step: Optional[int] = None
    steps_completed: Optional[List[bool]] = None
    total_cost: Optional[float] = None
    advance_payment: Optional[float] = None
    deadline: Optional[datetime] = None
    notes: Optional[str] = None
    vendor_id: Optional[str] = None
    status: Optional[str] = None
    is_delivered: Optional[bool] = None
    delivery_date: Optional[datetime] = None
    final_payment: Optional[float] = None

class OrderResponse(BaseModel):
    id: str
    order_number: str
    product_type: str
    custom_category_name: Optional[str]
    customer: CustomerInfo
    current_step: int
    steps_completed: List[bool]
    total_steps: int
    total_cost: Optional[float]
    advance_payment: Optional[float]
    balance: Optional[float]
    deadline: Optional[datetime]
    photos: List[str]
    vendor_id: Optional[str]
    notes: Optional[str]
    status: str
    is_delivered: bool
    delivery_date: Optional[datetime]
    final_payment: Optional[float]
    created_by: str
    created_at: datetime
    updated_at: datetime

class PhotoUpload(BaseModel):
    order_id: str
    photo_base64: str

class VendorCreate(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    specialty: List[str]
    notes: Optional[str] = None

class VendorUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    specialty: Optional[List[str]] = None
    notes: Optional[str] = None

class VendorResponse(BaseModel):
    id: str
    name: str
    phone: str
    email: Optional[str]
    specialty: List[str]
    notes: Optional[str]
    created_at: datetime

class EmployeeCreate(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    salary: float
    joining_date: datetime
    designation: Optional[str] = None
    notes: Optional[str] = None

class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    salary: Optional[float] = None
    joining_date: Optional[datetime] = None
    designation: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

class EmployeeResponse(BaseModel):
    id: str
    name: str
    phone: str
    email: Optional[str]
    salary: float
    joining_date: datetime
    designation: Optional[str]
    notes: Optional[str]
    is_active: bool
    created_at: datetime

class AttendanceRecord(BaseModel):
    employee_id: str
    date: datetime
    is_present: bool
    notes: Optional[str] = None

class AttendanceResponse(BaseModel):
    id: str
    employee_id: str
    date: datetime
    is_present: bool
    notes: Optional[str]

# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def get_product_steps(product_type: str) -> List[str]:
    steps_map = {
        "wedding_cards": [
            "Create design with details",
            "Send to party for proof reading",
            "Double check yourself",
            "Print batar paper and send for printing"
        ],
        "visiting_cards": [
            "Create design",
            "Send for proof reading to party",
            "Double check yourself",
            "Mail files to printing vendor"
        ],
        "bill_books": [
            "Create design",
            "Send for proof reading to party",
            "Double check yourself",
            "Mail files to printing vendor",
            "Send paper from vendor to printing vendor"
        ],
        "other": [
            "Create design",
            "Send for proof reading",
            "Double check",
            "Send to vendor/printing"
        ]
    }
    return steps_map.get(product_type, steps_map["other"])

def generate_order_number() -> str:
    from datetime import datetime
    return f"ORD-{datetime.now().strftime('%Y%m%d%H%M%S')}"

def calculate_balance(total_cost: Optional[float], advance_payment: Optional[float]) -> Optional[float]:
    if total_cost is None:
        return None
    advance = advance_payment or 0
    return total_cost - advance

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_count = await db.users.count_documents({})
    if user_count >= 5:
        raise HTTPException(status_code=400, detail="Maximum user limit reached (5 users)")
    
    user_dict = {
        "name": user_data.name,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "role": user_data.role,
        "created_at": datetime.utcnow()
    }
    
    result = await db.users.insert_one(user_dict)
    user_dict["_id"] = result.inserted_id
    
    access_token = create_access_token({"sub": str(result.inserted_id)})
    
    user_response = UserResponse(
        id=str(result.inserted_id),
        name=user_dict["name"],
        email=user_dict["email"],
        role=user_dict["role"],
        created_at=user_dict["created_at"]
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token({"sub": str(user["_id"])})
    
    user_response = UserResponse(
        id=str(user["_id"]),
        name=user["name"],
        email=user["email"],
        role=user["role"],
        created_at=user["created_at"]
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=str(current_user["_id"]),
        name=current_user["name"],
        email=current_user["email"],
        role=current_user["role"],
        created_at=current_user["created_at"]
    )

# ==================== ORDER ROUTES ====================

@api_router.post("/orders", response_model=OrderResponse)
async def create_order(order_data: OrderCreate, current_user: dict = Depends(get_current_user)):
    steps = get_product_steps(order_data.product_type)
    balance = calculate_balance(order_data.total_cost, order_data.advance_payment)
    
    order_dict = {
        "order_number": generate_order_number(),
        "product_type": order_data.product_type,
        "custom_category_name": order_data.custom_category_name,
        "customer": order_data.customer.dict(),
        "current_step": 0,
        "steps_completed": [False] * len(steps),
        "total_steps": len(steps),
        "total_cost": order_data.total_cost,
        "advance_payment": order_data.advance_payment,
        "balance": balance,
        "deadline": order_data.deadline,
        "photos": [],
        "vendor_id": order_data.vendor_id,
        "notes": order_data.notes,
        "status": "in_progress",
        "is_delivered": False,
        "delivery_date": None,
        "final_payment": 0,
        "created_by": str(current_user["_id"]),
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    result = await db.orders.insert_one(order_dict)
    order_dict["_id"] = result.inserted_id
    
    return OrderResponse(
        id=str(order_dict["_id"]),
        order_number=order_dict["order_number"],
        product_type=order_dict["product_type"],
        custom_category_name=order_dict["custom_category_name"],
        customer=CustomerInfo(**order_dict["customer"]),
        current_step=order_dict["current_step"],
        steps_completed=order_dict["steps_completed"],
        total_steps=order_dict["total_steps"],
        total_cost=order_dict["total_cost"],
        advance_payment=order_dict["advance_payment"],
        balance=order_dict["balance"],
        deadline=order_dict["deadline"],
        photos=order_dict["photos"],
        vendor_id=order_dict["vendor_id"],
        notes=order_dict["notes"],
        status=order_dict["status"],
        is_delivered=order_dict["is_delivered"],
        delivery_date=order_dict["delivery_date"],
        final_payment=order_dict["final_payment"],
        created_by=order_dict["created_by"],
        created_at=order_dict["created_at"],
        updated_at=order_dict["updated_at"]
    )

@api_router.get("/orders", response_model=List[OrderResponse])
async def get_orders(
    status: Optional[str] = None,
    product_type: Optional[str] = None,
    search: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    
    if status:
        query["status"] = status
    if product_type:
        query["product_type"] = product_type
    if search:
        query["$or"] = [
            {"order_number": {"$regex": search, "$options": "i"}},
            {"customer.name": {"$regex": search, "$options": "i"}},
            {"customer.phone": {"$regex": search, "$options": "i"}}
        ]
    
    orders = await db.orders.find(query).sort("created_at", -1).to_list(1000)
    
    return [
        OrderResponse(
            id=str(order["_id"]),
            order_number=order["order_number"],
            product_type=order["product_type"],
            custom_category_name=order.get("custom_category_name"),
            customer=CustomerInfo(**order["customer"]),
            current_step=order["current_step"],
            steps_completed=order["steps_completed"],
            total_steps=order["total_steps"],
            total_cost=order.get("total_cost"),
            advance_payment=order.get("advance_payment"),
            balance=order.get("balance"),
            deadline=order.get("deadline"),
            photos=order.get("photos", []),
            vendor_id=order.get("vendor_id"),
            notes=order.get("notes"),
            status=order["status"],
            is_delivered=order.get("is_delivered", False),
            delivery_date=order.get("delivery_date"),
            final_payment=order.get("final_payment", 0),
            created_by=order["created_by"],
            created_at=order["created_at"],
            updated_at=order["updated_at"]
        )
        for order in orders
    ]

@api_router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_order(order_id: str, current_user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    return OrderResponse(
        id=str(order["_id"]),
        order_number=order["order_number"],
        product_type=order["product_type"],
        custom_category_name=order.get("custom_category_name"),
        customer=CustomerInfo(**order["customer"]),
        current_step=order["current_step"],
        steps_completed=order["steps_completed"],
        total_steps=order["total_steps"],
        total_cost=order.get("total_cost"),
        advance_payment=order.get("advance_payment"),
        balance=order.get("balance"),
        deadline=order.get("deadline"),
        photos=order.get("photos", []),
        vendor_id=order.get("vendor_id"),
        notes=order.get("notes"),
        status=order["status"],
        is_delivered=order.get("is_delivered", False),
        delivery_date=order.get("delivery_date"),
        final_payment=order.get("final_payment", 0),
        created_by=order["created_by"],
        created_at=order["created_at"],
        updated_at=order["updated_at"]
    )

@api_router.put("/orders/{order_id}", response_model=OrderResponse)
async def update_order(
    order_id: str,
    order_data: OrderUpdate,
    current_user: dict = Depends(get_current_user)
):
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    update_dict = {"updated_at": datetime.utcnow()}
    
    if order_data.customer:
        update_dict["customer"] = order_data.customer.dict()
    if order_data.current_step is not None:
        update_dict["current_step"] = order_data.current_step
    if order_data.steps_completed is not None:
        update_dict["steps_completed"] = order_data.steps_completed
    if order_data.total_cost is not None:
        update_dict["total_cost"] = order_data.total_cost
    if order_data.advance_payment is not None:
        update_dict["advance_payment"] = order_data.advance_payment
    
    # Recalculate balance
    if order_data.total_cost is not None or order_data.advance_payment is not None:
        total = order_data.total_cost if order_data.total_cost is not None else order.get("total_cost")
        advance = order_data.advance_payment if order_data.advance_payment is not None else order.get("advance_payment")
        update_dict["balance"] = calculate_balance(total, advance)
    
    if order_data.deadline is not None:
        update_dict["deadline"] = order_data.deadline
    if order_data.notes is not None:
        update_dict["notes"] = order_data.notes
    if order_data.vendor_id is not None:
        update_dict["vendor_id"] = order_data.vendor_id
    if order_data.status:
        update_dict["status"] = order_data.status
    
    await db.orders.update_one({"_id": ObjectId(order_id)}, {"$set": update_dict})
    
    updated_order = await db.orders.find_one({"_id": ObjectId(order_id)})
    
    return OrderResponse(
        id=str(updated_order["_id"]),
        order_number=updated_order["order_number"],
        product_type=updated_order["product_type"],
        customer=CustomerInfo(**updated_order["customer"]),
        current_step=updated_order["current_step"],
        steps_completed=updated_order["steps_completed"],
        total_steps=updated_order["total_steps"],
        total_cost=updated_order.get("total_cost"),
        advance_payment=updated_order.get("advance_payment"),
        balance=updated_order.get("balance"),
        deadline=updated_order.get("deadline"),
        photos=updated_order.get("photos", []),
        vendor_id=updated_order.get("vendor_id"),
        notes=updated_order.get("notes"),
        status=updated_order["status"],
        created_by=updated_order["created_by"],
        created_at=updated_order["created_at"],
        updated_at=updated_order["updated_at"]
    )

@api_router.post("/orders/{order_id}/toggle-step")
async def toggle_step(order_id: str, step_index: int, current_user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    steps_completed = order["steps_completed"]
    if step_index < len(steps_completed):
        # Toggle the step
        steps_completed[step_index] = not steps_completed[step_index]
        
        # Update current step
        current_step = step_index
        for i in range(len(steps_completed)):
            if not steps_completed[i]:
                current_step = i
                break
        else:
            current_step = len(steps_completed) - 1
        
        # Check if all steps completed
        status = "completed" if all(steps_completed) else "in_progress"
        
        await db.orders.update_one(
            {"_id": ObjectId(order_id)},
            {
                "$set": {
                    "steps_completed": steps_completed,
                    "current_step": current_step,
                    "status": status,
                    "updated_at": datetime.utcnow()
                }
            }
        )
    
    return {"message": "Step toggled successfully", "is_checked": steps_completed[step_index]}

@api_router.post("/orders/{order_id}/photos")
async def upload_photo(
    order_id: str,
    photo_data: PhotoUpload,
    current_user: dict = Depends(get_current_user)
):
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    await db.orders.update_one(
        {"_id": ObjectId(order_id)},
        {
            "$push": {"photos": photo_data.photo_base64},
            "$set": {"updated_at": datetime.utcnow()}
        }
    )
    
    return {"message": "Photo uploaded successfully"}

@api_router.delete("/orders/{order_id}/photos/{photo_index}")
async def delete_photo(
    order_id: str,
    photo_index: int,
    current_user: dict = Depends(get_current_user)
):
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    photos = order.get("photos", [])
    if photo_index < len(photos):
        photos.pop(photo_index)
        await db.orders.update_one(
            {"_id": ObjectId(order_id)},
            {
                "$set": {
                    "photos": photos,
                    "updated_at": datetime.utcnow()
                }
            }
        )
    
    return {"message": "Photo deleted successfully"}

# ==================== VENDOR ROUTES ====================

@api_router.post("/vendors", response_model=VendorResponse)
async def create_vendor(vendor_data: VendorCreate, current_user: dict = Depends(get_current_user)):
    vendor_dict = {
        "name": vendor_data.name,
        "phone": vendor_data.phone,
        "email": vendor_data.email,
        "specialty": vendor_data.specialty,
        "notes": vendor_data.notes,
        "created_at": datetime.utcnow()
    }
    
    result = await db.vendors.insert_one(vendor_dict)
    vendor_dict["_id"] = result.inserted_id
    
    return VendorResponse(
        id=str(vendor_dict["_id"]),
        name=vendor_dict["name"],
        phone=vendor_dict["phone"],
        email=vendor_dict["email"],
        specialty=vendor_dict["specialty"],
        notes=vendor_dict["notes"],
        created_at=vendor_dict["created_at"]
    )

@api_router.get("/vendors", response_model=List[VendorResponse])
async def get_vendors(current_user: dict = Depends(get_current_user)):
    vendors = await db.vendors.find().sort("name", 1).to_list(1000)
    
    return [
        VendorResponse(
            id=str(vendor["_id"]),
            name=vendor["name"],
            phone=vendor["phone"],
            email=vendor.get("email"),
            specialty=vendor["specialty"],
            notes=vendor.get("notes"),
            created_at=vendor["created_at"]
        )
        for vendor in vendors
    ]

@api_router.get("/vendors/{vendor_id}", response_model=VendorResponse)
async def get_vendor(vendor_id: str, current_user: dict = Depends(get_current_user)):
    vendor = await db.vendors.find_one({"_id": ObjectId(vendor_id)})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    
    return VendorResponse(
        id=str(vendor["_id"]),
        name=vendor["name"],
        phone=vendor["phone"],
        email=vendor.get("email"),
        specialty=vendor["specialty"],
        notes=vendor.get("notes"),
        created_at=vendor["created_at"]
    )

@api_router.put("/vendors/{vendor_id}", response_model=VendorResponse)
async def update_vendor(
    vendor_id: str,
    vendor_data: VendorUpdate,
    current_user: dict = Depends(get_current_user)
):
    vendor = await db.vendors.find_one({"_id": ObjectId(vendor_id)})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    
    update_dict = {}
    if vendor_data.name:
        update_dict["name"] = vendor_data.name
    if vendor_data.phone:
        update_dict["phone"] = vendor_data.phone
    if vendor_data.email is not None:
        update_dict["email"] = vendor_data.email
    if vendor_data.specialty:
        update_dict["specialty"] = vendor_data.specialty
    if vendor_data.notes is not None:
        update_dict["notes"] = vendor_data.notes
    
    await db.vendors.update_one({"_id": ObjectId(vendor_id)}, {"$set": update_dict})
    
    updated_vendor = await db.vendors.find_one({"_id": ObjectId(vendor_id)})
    
    return VendorResponse(
        id=str(updated_vendor["_id"]),
        name=updated_vendor["name"],
        phone=updated_vendor["phone"],
        email=updated_vendor.get("email"),
        specialty=updated_vendor["specialty"],
        notes=updated_vendor.get("notes"),
        created_at=updated_vendor["created_at"]
    )

@api_router.delete("/vendors/{vendor_id}")
async def delete_vendor(vendor_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.vendors.delete_one({"_id": ObjectId(vendor_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vendor not found")
    
    return {"message": "Vendor deleted successfully"}

# ==================== EMPLOYEE ROUTES ====================

@api_router.post("/employees", response_model=EmployeeResponse)
async def create_employee(employee_data: EmployeeCreate, current_user: dict = Depends(get_current_user)):
    employee_dict = {
        "name": employee_data.name,
        "phone": employee_data.phone,
        "email": employee_data.email,
        "salary": employee_data.salary,
        "joining_date": employee_data.joining_date,
        "designation": employee_data.designation,
        "notes": employee_data.notes,
        "is_active": True,
        "created_at": datetime.utcnow()
    }
    
    result = await db.employees.insert_one(employee_dict)
    employee_dict["_id"] = result.inserted_id
    
    return EmployeeResponse(
        id=str(employee_dict["_id"]),
        name=employee_dict["name"],
        phone=employee_dict["phone"],
        email=employee_dict["email"],
        salary=employee_dict["salary"],
        joining_date=employee_dict["joining_date"],
        designation=employee_dict["designation"],
        notes=employee_dict["notes"],
        is_active=employee_dict["is_active"],
        created_at=employee_dict["created_at"]
    )

@api_router.get("/employees", response_model=List[EmployeeResponse])
async def get_employees(
    is_active: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if is_active is not None:
        query["is_active"] = is_active
    
    employees = await db.employees.find(query).sort("name", 1).to_list(1000)
    
    return [
        EmployeeResponse(
            id=str(emp["_id"]),
            name=emp["name"],
            phone=emp["phone"],
            email=emp.get("email"),
            salary=emp["salary"],
            joining_date=emp["joining_date"],
            designation=emp.get("designation"),
            notes=emp.get("notes"),
            is_active=emp["is_active"],
            created_at=emp["created_at"]
        )
        for emp in employees
    ]

@api_router.get("/employees/{employee_id}", response_model=EmployeeResponse)
async def get_employee(employee_id: str, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"_id": ObjectId(employee_id)})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    return EmployeeResponse(
        id=str(employee["_id"]),
        name=employee["name"],
        phone=employee["phone"],
        email=employee.get("email"),
        salary=employee["salary"],
        joining_date=employee["joining_date"],
        designation=employee.get("designation"),
        notes=employee.get("notes"),
        is_active=employee["is_active"],
        created_at=employee["created_at"]
    )

@api_router.put("/employees/{employee_id}", response_model=EmployeeResponse)
async def update_employee(
    employee_id: str,
    employee_data: EmployeeUpdate,
    current_user: dict = Depends(get_current_user)
):
    employee = await db.employees.find_one({"_id": ObjectId(employee_id)})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    update_dict = {}
    if employee_data.name:
        update_dict["name"] = employee_data.name
    if employee_data.phone:
        update_dict["phone"] = employee_data.phone
    if employee_data.email is not None:
        update_dict["email"] = employee_data.email
    if employee_data.salary is not None:
        update_dict["salary"] = employee_data.salary
    if employee_data.joining_date is not None:
        update_dict["joining_date"] = employee_data.joining_date
    if employee_data.designation is not None:
        update_dict["designation"] = employee_data.designation
    if employee_data.notes is not None:
        update_dict["notes"] = employee_data.notes
    if employee_data.is_active is not None:
        update_dict["is_active"] = employee_data.is_active
    
    await db.employees.update_one({"_id": ObjectId(employee_id)}, {"$set": update_dict})
    
    updated_employee = await db.employees.find_one({"_id": ObjectId(employee_id)})
    
    return EmployeeResponse(
        id=str(updated_employee["_id"]),
        name=updated_employee["name"],
        phone=updated_employee["phone"],
        email=updated_employee.get("email"),
        salary=updated_employee["salary"],
        joining_date=updated_employee["joining_date"],
        designation=updated_employee.get("designation"),
        notes=updated_employee.get("notes"),
        is_active=updated_employee["is_active"],
        created_at=updated_employee["created_at"]
    )

@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str, current_user: dict = Depends(get_current_user)):
    # Soft delete - mark as inactive
    result = await db.employees.update_one(
        {"_id": ObjectId(employee_id)},
        {"$set": {"is_active": False}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    return {"message": "Employee deactivated successfully"}

# ==================== ATTENDANCE ROUTES ====================

@api_router.post("/attendance", response_model=AttendanceResponse)
async def mark_attendance(
    attendance_data: AttendanceRecord,
    current_user: dict = Depends(get_current_user)
):
    # Check if attendance already exists for this date
    existing = await db.attendance.find_one({
        "employee_id": attendance_data.employee_id,
        "date": attendance_data.date
    })
    
    if existing:
        # Update existing
        await db.attendance.update_one(
            {"_id": existing["_id"]},
            {"$set": {
                "is_present": attendance_data.is_present,
                "notes": attendance_data.notes
            }}
        )
        return AttendanceResponse(
            id=str(existing["_id"]),
            employee_id=attendance_data.employee_id,
            date=attendance_data.date,
            is_present=attendance_data.is_present,
            notes=attendance_data.notes
        )
    
    # Create new
    attendance_dict = {
        "employee_id": attendance_data.employee_id,
        "date": attendance_data.date,
        "is_present": attendance_data.is_present,
        "notes": attendance_data.notes
    }
    
    result = await db.attendance.insert_one(attendance_dict)
    
    return AttendanceResponse(
        id=str(result.inserted_id),
        employee_id=attendance_data.employee_id,
        date=attendance_data.date,
        is_present=attendance_data.is_present,
        notes=attendance_data.notes
    )

@api_router.get("/attendance/{employee_id}", response_model=List[AttendanceResponse])
async def get_employee_attendance(
    employee_id: str,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {"employee_id": employee_id}
    
    if start_date or end_date:
        date_query = {}
        if start_date:
            date_query["$gte"] = start_date
        if end_date:
            date_query["$lte"] = end_date
        query["date"] = date_query
    
    records = await db.attendance.find(query).sort("date", -1).to_list(1000)
    
    return [
        AttendanceResponse(
            id=str(record["_id"]),
            employee_id=record["employee_id"],
            date=record["date"],
            is_present=record["is_present"],
            notes=record.get("notes")
        )
        for record in records
    ]

# ==================== DASHBOARD STATS ====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    total_orders = await db.orders.count_documents({})
    active_orders = await db.orders.count_documents({"status": "in_progress"})
    completed_orders = await db.orders.count_documents({"status": "completed"})
    
    # Get orders with pending steps or approaching deadlines
    orders = await db.orders.find({"status": "in_progress"}).to_list(1000)
    
    urgent_orders = []
    for order in orders:
        if order.get("deadline"):
            days_until = (order["deadline"] - datetime.utcnow()).days
            if days_until <= 2:
                urgent_orders.append(str(order["_id"]))
    
    # Employee salary alerts (7 days before month end)
    today = datetime.utcnow()
    days_in_month = (today.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
    days_until_month_end = (days_in_month - today).days
    
    salary_alerts = []
    if days_until_month_end <= 7:
        employees = await db.employees.find({"is_active": True}).to_list(1000)
        salary_alerts = [str(emp["_id"]) for emp in employees]
    
    return {
        "total_orders": total_orders,
        "active_orders": active_orders,
        "completed_orders": completed_orders,
        "urgent_orders_count": len(urgent_orders),
        "urgent_order_ids": urgent_orders,
        "salary_alerts_count": len(salary_alerts),
        "salary_alert_ids": salary_alerts,
        "days_until_month_end": days_until_month_end
    }

# ==================== SALES ANALYTICS ====================

@api_router.get("/analytics/sales")
async def get_sales_analytics(
    period: str = "daily",  # daily, weekly, monthly
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: dict = Depends(get_current_user)
):
    # Set default date range
    if not end_date:
        end_date = datetime.utcnow()
    
    if not start_date:
        if period == "daily":
            start_date = end_date.replace(hour=0, minute=0, second=0, microsecond=0)
        elif period == "weekly":
            start_date = end_date - timedelta(days=7)
        else:  # monthly
            start_date = end_date - timedelta(days=30)
    
    # Get all orders in date range
    query = {
        "created_at": {
            "$gte": start_date,
            "$lte": end_date
        }
    }
    
    orders = await db.orders.find(query).to_list(10000)
    
    # Calculate totals
    total_sales = 0
    total_received = 0
    total_pending = 0
    delivered_count = 0
    pending_delivery_count = 0
    
    for order in orders:
        cost = order.get("total_cost", 0) or 0
        advance = order.get("advance_payment", 0) or 0
        final_payment = order.get("final_payment", 0) or 0
        
        total_sales += cost
        total_received += (advance + final_payment)
        total_pending += (cost - advance - final_payment)
        
        if order.get("is_delivered", False):
            delivered_count += 1
        else:
            pending_delivery_count += 1
    
    return {
        "period": period,
        "start_date": start_date,
        "end_date": end_date,
        "total_orders": len(orders),
        "total_sales": round(total_sales, 2),
        "total_received": round(total_received, 2),
        "total_pending": round(total_pending, 2),
        "delivered_count": delivered_count,
        "pending_delivery_count": pending_delivery_count
    }

@api_router.post("/orders/{order_id}/mark-delivered")
async def mark_order_delivered(
    order_id: str,
    final_payment: float,
    current_user: dict = Depends(get_current_user)
):
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # Calculate new balance
    total_cost = order.get("total_cost", 0) or 0
    advance = order.get("advance_payment", 0) or 0
    new_balance = total_cost - advance - final_payment
    
    await db.orders.update_one(
        {"_id": ObjectId(order_id)},
        {
            "$set": {
                "is_delivered": True,
                "delivery_date": datetime.utcnow(),
                "final_payment": final_payment,
                "balance": new_balance,
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    return {
        "message": "Order marked as delivered",
        "final_payment": final_payment,
        "remaining_balance": new_balance
    }

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port)