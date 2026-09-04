# TPD_CRM Authentication Truth Report

## Investigation Findings

| Field / Attribute | Database Value | Verification Status |
|---|---|---|
| **Account Email** | `admin@example.com` | Verified present in `users` table |
| **Account Name** | System Administrator | Verified |
| **Employee Code** | `EMP-001` | Verified |
| **Status / Active** | `status: "Active"`, `isActive: true` | Verified |
| **Login Access** | `loginAccess: true` | Verified |
| **Soft Delete** | `deletedAt: null` | Verified |
| **Role Mappings** | `Super Admin` (116 permissions) | Verified |
| **Password Hash** | Valid bcrypt hash for `admin123` | Verified & Tested via API |
| **JWT Secret** | 128-bit secret configured | Verified |
| **Login Endpoint** | `POST /api/auth/login` | Returns 200 OK with valid JWT |
| **Session Profile** | `GET /api/auth/me` | Returns user data + permissions |

## API Test Output

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "7815b46e-0349-4cf2-b724-08a5ed7410e7",
      "email": "admin@example.com",
      "firstName": "System",
      "lastName": "Administrator",
      "roles": ["Super Admin"]
    }
  }
}
```
