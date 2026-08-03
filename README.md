# Petty Cash Management System (Enterprise Suite)

A production-ready, full-stack **Petty Cash Management System** built with **React 19**, **Vite**, **Tailwind CSS**, **Node.js (ES6 ESM)**, **Sequelize ORM**, **MySQL**, **Redis**, **BullMQ**, and **Cloudflare R2**.

---

## 🚀 Key Features

- **End-to-End Request Lifecycle**:
  `Staff Request` → `Principal Review` → `Finance Review` → `Cheque Issuance` → `Wallet Credit` → `Expense Settlement`
- **ACID Database Transactions**: Guaranteed atomic state transitions and wallet top-ups via `sequelize.transaction()`.
- **Automated 4-Working-Day Expiration Engine**: Background cron job (`0 * * * *`) that automatically returns inactive Finance review requests back to Principal review while **skipping Saturdays, Sundays, and dynamic company holidays**.
- **Cloudflare R2 Bucket Integration**: Cloud document storage via S3-compatible API with seamless local disk fallback mode.
- **20% Low Balance Alert System**: Automatic background warning trigger whenever user wallet balance drops below 20% of credited funds.
- **Analytics & 8 Exportable Reports**: Real-time generation of **PDF**, **Excel**, and **CSV** files for Wallet, Expense, Ledger, Category, Monthly, User, Approval, Rejected, and Pending reports.
- **In-App Notification Center**: Real-time notification drawer with unread count badge, search, pagination, and mark-as-read controls.
- **Admin Management Hub**: Staff CRUD, Category CRUD, Holiday Calendar management, System Settings, and Bulk Approval/Rejection tools.
- **Dark Mode Support & Code Splitting**: Theme switcher persisted in local storage with `React.lazy()` bundle splitting.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS, Redux Toolkit, React Router v6, Chart.js, Framer Motion |
| **Backend** | Node.js (ES6 Modules), Express.js, Sequelize ORM, MySQL |
| **Caching & Queues** | Redis, BullMQ (Async Email & Notification Consumers) |
| **Cloud Storage** | Cloudflare R2 Bucket (S3 API via `@aws-sdk/client-s3`) / Local Disk Fallback |
| **Security** | JWT Access & Refresh Tokens, Helmet, CORS, Express Rate Limiting |

---

## 📐 System Architecture & Workflow Diagram

```mermaid
graph TD
    Staff[Staff User] -->|1. Submit Request| Submitted[Status: SUBMITTED]
    Submitted -->|2. Principal Review| PrincipalChoice{Principal Decision}
    
    PrincipalChoice -->|Full/Partial Approve| ApprovedPrincipal[Status: APPROVED_PRINCIPAL]
    PrincipalChoice -->|Reject| RejectedPrincipal[Status: REJECTED_PRINCIPAL]
    PrincipalChoice -->|Request Clarification| Clarification[Status: CLARIFICATION_REQUESTED]
    
    Clarification -->|Staff Answer| Submitted
    
    ApprovedPrincipal -->|3. Finance Review| FinanceChoice{Finance Decision}
    FinanceChoice -->|Full/Partial Approve| ApprovedFinance[Status: APPROVED_FINANCE]
    FinanceChoice -->|Reject| RejectedFinance[Status: REJECTED_FINANCE]
    
    ApprovedPrincipal -->|4 Working Days Expired| ExpiredReturn[Status: EXPIRED_RETURNED]
    ExpiredReturn -->|Auto Return| PrincipalChoice
    
    ApprovedFinance -->|4. Issue Cheque| ChequeIssued[Status: CHEQUE_ISSUED]
    ChequeIssued -->|5. Cheque Cleared| WalletCredited[Status: WALLET_CREDITED]
    WalletCredited -->|6. Settle Receipts| ExpenseSettled[Status: EXPENSE_SETTLED]
```

---

## 🗄️ Database Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : owns
    USER ||--o{ PETTY_CASH_REQUEST : submits
    USER ||--o1 WALLET : owns
    USER ||--o{ EXPENSE_ENTRY : records
    USER ||--o{ NOTIFICATION : receives
    
    PETTY_CASH_REQUEST ||--o{ REQUEST_AUDIT_LOG : logs
    PETTY_CASH_REQUEST ||--o1 CHEQUE : issues
    PETTY_CASH_REQUEST ||--o{ EXPENSE_ENTRY : settles
    
    WALLET ||--o{ WALLET_LEDGER : records

    USER {
        uuid id PK
        string name
        string email
        enum role "Staff | Principal | Finance Head"
        boolean isVerified
    }
    
    PETTY_CASH_REQUEST {
        uuid id PK
        string title
        decimal requestedAmount
        decimal approvedAmount
        enum status
        uuid userId FK
    }

    WALLET {
        uuid id PK
        uuid userId FK
        decimal balance
    }

    WALLET_LEDGER {
        uuid id PK
        uuid walletId FK
        enum type "CREDIT | DEBIT"
        decimal amount
        decimal balanceAfter
    }

    EXPENSE_ENTRY {
        uuid id PK
        uuid userId FK
        string title
        decimal amount
        string receiptUrl
        string invoiceUrl
    }
```

---

## 🚀 Quickstart & Setup Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **MySQL**: v8.0 or higher
- **Redis**: v6.0 or higher

### 2. Installation
Clone the repository and install workspace dependencies:
```bash
npm install
```

### 3. Environment Setup
Create a `.env` file in the root directory using the template below:
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASS=password
DB_NAME=petty_cash_db

REDIS_HOST=127.0.0.1
REDIS_PORT=6379

JWT_ACCESS_SECRET=your_jwt_access_secret_123!
JWT_REFRESH_SECRET=your_jwt_refresh_secret_321!
```

### 4. Running the Application Locally
Start both backend and frontend concurrently:
```bash
npm run dev
```
- **Frontend Dashboard**: `http://localhost:5173`
- **Backend REST API**: `http://localhost:5000/api`
- **Swagger Documentation**: `http://localhost:5000/api/docs`

---

## 📖 API Endpoints Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | System health & memory diagnostics |
| `POST` | `/api/auth/login` | Public | User login & JWT cookie issuance |
| `GET` | `/api/requests` | Authenticated | List petty cash requests |
| `POST` | `/api/requests/:id/principal-review` | Principal | Review request (Approve/Reject/Clarify) |
| `POST` | `/api/requests/:id/finance-review` | Finance Head | Review request (Approve/Reject/Clarify) |
| `POST` | `/api/requests/:id/issue-cheque` | Finance Head | Issue cheque details |
| `POST` | `/api/expenses` | Authenticated | Submit expense entry with receipt files |
| `GET` | `/api/reports/:reportType` | Authenticated | Get analytics report JSON |
| `GET` | `/api/reports/:reportType/export` | Authenticated | Export report in **PDF**, **Excel**, or **CSV** |

---

## 📦 Production Deployment Guide

### PM2 Process Manager
Start backend cluster via PM2:
```bash
pm2 start ecosystem.config.cjs
```

### Nginx Reverse Proxy
Copy `nginx.conf` to `/etc/nginx/sites-available/pettycash` and enable it:
```bash
sudo cp nginx.conf /etc/nginx/sites-available/pettycash
sudo ln -s /etc/nginx/sites-available/pettycash /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```
