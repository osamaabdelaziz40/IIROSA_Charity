# User Activity Implementation Guide

## Overview

The user activity feature displays audit logs from the database in a beautiful timeline modal. When users click the **عرض النشاط** (View Activity) button, they see a complete history of all actions performed by that user including:

- **Login/Logout** events
- **Create** operations (new families, children, parents, etc.)
- **Update** operations (with field-level changes)
- **Delete** operations
- **IP Address** tracking
- **Timestamp** of each action

---

## Backend Implementation (✅ COMPLETE)

### API Endpoint

**GET** `/api/usermanagement/{userId}/activity`

#### Parameters
- `userId` (Guid) - The user ID to fetch activities for

#### Response Example
```json
{
  "userId": "0a4aa112-8470-43d7-9d80-5c995e3a0d90",
  "userName": "admin@example.com",
  "fullName": "أحمد محمد",
  "totalCount": 45,
  "activities": [
	{
	  "timestamp": "2024-01-15T14:30:00Z",
	  "action": "Login",
	  "entity": "Authentication",
	  "entityId": null,
	  "details": null,
	  "ipAddress": "192.168.1.100",
	  "userName": "admin@example.com"
	},
	{
	  "timestamp": "2024-01-15T14:15:00Z",
	  "action": "Create",
	  "entity": "Family",
	  "entityId": "550e8400-e29b-41d4-a716-446655440000",
	  "details": "{\"familyName\": {\"old\": null, \"new\": \"Al-Zahir\"}, \"address\": {\"old\": null, \"new\": \"Cairo\"}}",
	  "ipAddress": "192.168.1.100",
	  "userName": "admin@example.com"
	},
	{
	  "timestamp": "2024-01-15T14:00:00Z",
	  "action": "Update",
	  "entity": "Child",
	  "entityId": "660f9511-f30c-52e5-b827-557766551111",
	  "details": "{\"firstName\": {\"old\": \"Ahmed\", \"new\": \"Ahmad\"}, \"age\": {\"old\": \"10\", \"new\": \"11\"}}",
	  "ipAddress": "192.168.1.100",
	  "userName": "admin@example.com"
	}
  ]
}
```

### Database Schema

The endpoint queries the **AuditLog** table:

| Column | Type | Description |
|--------|------|-------------|
| AuditLogId | Guid | Primary key |
| EntityType | string | Type of entity (Family, Child, Parent, etc.) |
| EntityId | Guid? | ID of the affected entity |
| Operation | string | Type of operation (Create, Update, Delete, Login, Logout) |
| UserId | Guid? | User who performed the action |
| UserName | string | Username who performed the action |
| IpAddress | string | Source IP address |
| Timestamp | DateTime | When the action occurred |
| FieldChanges | string | JSON of field changes (old → new) |
| AdditionalContext | string | Additional metadata |

### Implementation Details

**File:** `Backend/src/IIROSA.Api/Controllers/UserManagementController.cs`

**Changes made:**
1. ✅ Injected `IAuditService` into the controller
2. ✅ Replaced mocking code with real database queries
3. ✅ Implemented activity filtering by UserId
4. ✅ Mapped AuditLog entries to activity response
5. ✅ Added proper error handling

**Key Method:**
```csharp
[HttpGet("{id}/activity")]
[AccessAuthorize(Roles = "Charity", Permissions = "users.view")]
public async Task<ActionResult> GetUserActivity(Guid id)
{
	// Fetches last 100 audit log entries for user
	// Maps to activity response with proper formatting
	// Returns 404 if user not found or access denied
	// Returns 500 on error with descriptive message
}
```

---

## Frontend Implementation

### Step 1: Include JavaScript File

Add this to your page or layout header:

```html
<script src="/assets/js/user-activity-modal.js"></script>
```

### Step 2: Add Activity Button to Your User List

In your user management table or list, add this button for each user:

```html
<button class="btn btn-outline-secondary mb-2" 
		data-activity-user-id="{userId}"
		type="button"
		title="عرض أنشطة المستخدم">
	<i class="fe fe-activity mr-2"></i>عرض النشاط
</button>
```

### Step 3: Example in User Table

```html
<table class="table">
  <thead>
	<tr>
	  <th>اسم المستخدم</th>
	  <th>الاسم الكامل</th>
	  <th>البريد الإلكتروني</th>
	  <th>الإجراءات</th>
	</tr>
  </thead>
  <tbody>
	@foreach (var user in users)
	{
	  <tr>
		<td>@user.UserName</td>
		<td>@user.FullName</td>
		<td>@user.Email</td>
		<td>
		  <div class="btn-group">
			<!-- Edit -->
			<button class="btn btn-sm btn-primary" onclick="editUser('@user.Id')">
			  <i class="fe fe-edit"></i> تعديل
			</button>

			<!-- Activity Button (NEW) -->
			<button class="btn btn-outline-secondary" 
					data-activity-user-id="@user.Id"
					type="button">
			  <i class="fe fe-activity mr-2"></i>عرض النشاط
			</button>

			<!-- Delete -->
			<button class="btn btn-sm btn-danger" onclick="deleteUser('@user.Id')">
			  <i class="fe fe-trash"></i> حذف
			</button>
		  </div>
		</td>
	  </tr>
	}
  </tbody>
</table>
```

### How It Works

1. **User clicks button** → JavaScript intercepts click
2. **Modal opens** → Loading spinner shows
3. **Fetch activities** → Calls `/api/usermanagement/{userId}/activity`
4. **Display results** → Timeline shows with proper formatting
5. **User can close** → Dismiss button closes modal

### Modal Features

✅ **Activity Timeline** - Vertical timeline with colored badges  
✅ **Relative Time** - Shows "2 hours ago" in addition to timestamp  
✅ **Field Changes** - Shows before/after values for updates  
✅ **IP Address** - Displays source IP for each action  
✅ **User Summary** - Shows user info and total action count  
✅ **Error Handling** - Graceful error messages if fetch fails  
✅ **Arabic Localization** - Full RTL/Arabic support  
✅ **Bootstrap Compatible** - Works with Bootstrap 4/5  

---

## Customization

### Change Activity Colors

Edit `user-activity-modal.js` section `.activity-item.*::before`:

```javascript
.activity-item.login::before {
	border-color: #28a745;  // Green for logins
}

.activity-item.update::before {
	border-color: #ffc107;  // Yellow for updates
}

.activity-item.delete::before {
	border-color: #dc3545;  // Red for deletes
}
```

### Change Modal Size

Edit modal initialization in HTML:

```html
<div class="modal-dialog modal-lg" role="document">  <!-- medium (default) -->
<div class="modal-dialog modal-xl" role="document">  <!-- extra large -->
<div class="modal-dialog modal-sm" role="document">  <!-- small -->
```

### Adjust Activity Date Format

Edit `formatDate()` method in `user-activity-modal.js`:

```javascript
const time = date.toLocaleString('ar-SA', {
	year: 'numeric',
	month: 'short',  // Change format
	day: 'numeric',
	// ...
});
```

### Change API Endpoint

Modify `baseUrl` in `UserActivityModal` constructor:

```javascript
this.baseUrl = '/api/custom/endpoint';  // Your custom endpoint
```

---

## Testing

### Manual Testing

1. **Click the button** → Modal should open
2. **Loading state** → Spinner should show then disappear
3. **Activities load** → User activities should display
4. **Click close** → Modal should dismiss
5. **Try again** → Should reload data correctly

### Test Different Scenarios

- **No activities** → "لا توجد أنشطة مسجلة" message
- **API error** → Error message displays
- **Different users** → Shows correct user data
- **Multiple actions** → Timeline shows all sorted by date

### Browser Console

Check for errors:
```javascript
// Should show loading and completion logs
console.log - Activity modal initialized
console.log - Fetching activities for user...
console.log - Activities loaded successfully
```

---

## Troubleshooting

### "لا توجد أنشطة مسجلة" (No Activities)

**Possible causes:**
- No audit logs recorded yet (perform an action first)
- User hasn't done any actions
- AuditLog table is empty

**Solution:**
- Create/update an entity to generate audit logs
- Check AuditLog table in database directly

### Modal doesn't open

**Possible causes:**
- JavaScript file not loaded
- Bootstrap not included
- Button missing `data-activity-user-id` attribute

**Solution:**
```html
<!-- Include in correct order -->
<script src="bootstrap.min.js"></script>
<script src="user-activity-modal.js"></script>

<!-- Verify button has attribute -->
<button data-activity-user-id="..." type="button">
```

### "An error occurred while retrieving user activity"

**Possible causes:**
- API not responding
- User ID invalid
- Authorization issue
- Database connection problem

**Solution:**
- Check browser console for detailed error
- Verify API endpoint is accessible
- Check Auth token is valid
- Verify user exists and permissions are correct

### Activities show 404 error on API

**Solution:**
1. Ensure `IAuditService` is registered in DI
2. Check AuditLog table exists in database
3. Verify user ID is valid GUID
4. Run migrations if needed

---

## Security Considerations

✅ **Authorization** - Endpoint requires `Charity` role with `users.view` permission  
✅ **User Isolation** - Can only view activities for allowed users (checked via `CanManage()`)  
✅ **Data Filtering** - Only shows activities for specific user, filtered by UserId  
✅ **Audit Trail** - All queries are logged in AuditLog table  
✅ **IP Tracking** - Each activity records source IP address  

---

## Performance Notes

- **Pagination** - Loads last 100 activities (configurable in controller)
- **Caching** - IAuditService may cache results (see audit service config)
- **Database Index** - Ensure AuditLog has index on UserId for fast queries

**Optimize if slow:**
```csharp
// In GetUserActivity()
var auditFilter = new AuditLogFilterDto
{
	UserId = id,
	Page = 1,
	PageSize = 50  // Reduce if too slow
};
```

---

## Example: Complete User Table View

```html
@{
	ViewData["Title"] = "إدارة المستخدمين";
}

<div class="page-wrapper">
	<div class="container-xl">
		<div class="page-header">
			<h1>@ViewData["Title"]</h1>
		</div>

		<div class="row">
			<div class="col-12">
				<div class="card">
					<div class="table-responsive">
						<table class="table card-table table-vcenter">
							<thead>
								<tr>
									<th>اسم المستخدم</th>
									<th>الاسم الكامل</th>
									<th>البريد الإلكتروني</th>
									<th>الحالة</th>
									<th>الإجراءات</th>
								</tr>
							</thead>
							<tbody>
								@foreach (var user in Model.Users)
								{
									<tr>
										<td>@user.UserName</td>
										<td>@user.FullName</td>
										<td>@user.Email</td>
										<td>
											<span class="badge bg-success">@(user.IsActive ? "نشط" : "معطل")</span>
										</td>
										<td>
											<div class="btn-group btn-group-sm" role="group">
												<button class="btn btn-primary"
														onclick="editUser('@user.Id')">
													<i class="fe fe-edit-2"></i> تعديل
												</button>
												<button class="btn btn-outline-secondary"
														data-activity-user-id="@user.Id"
														type="button"
														title="عرض أنشطة المستخدم">
													<i class="fe fe-activity"></i> النشاط
												</button>
												<button class="btn btn-danger"
														onclick="deleteUser('@user.Id')">
													<i class="fe fe-trash-2"></i> حذف
												</button>
											</div>
										</td>
									</tr>
								}
							</tbody>
						</table>
					</div>
				</div>
			</div>
		</div>
	</div>
</div>

<!-- Scripts -->
@section Scripts {
	<script src="/assets/js/user-activity-modal.js"></script>
	<script>
		function editUser(userId) {
			window.location.href = '/usermanagement/edit/' + userId;
		}

		function deleteUser(userId) {
			if (confirm('هل تريد حذف هذا المستخدم؟')) {
				// Call delete API
			}
		}
	</script>
}
```

---

## Summary

✅ **Backend**: API endpoint fully implemented with real database queries  
✅ **Frontend**: Interactive modal with timeline visualization  
✅ **Security**: Authorization and user isolation enforced  
✅ **Performance**: Paginated, indexed queries  
✅ **Localization**: Full Arabic/RTL support  
✅ **UX**: Beautiful, responsive design with real-time data  

**To implement:**
1. Add button to your user list/table
2. Include `user-activity-modal.js` file
3. Done! Activities will load on demand from database
