# Moc PMO Hub v2

## Overview
Moc PMO Hub is an enterprise Project Management Office application designed for managing tickets, tasks, challenges, and documents with comprehensive reporting and analytics. It aims to be a utility-focused, information-dense productivity interface inspired by Linear's design, emphasizing efficiency, clarity, and data visualization. The application centralizes PMO operations, enabling teams to track issues, manage workflows, monitor project challenges, and maintain documentation with role-based access control. It supports both English and Arabic (RTL) languages and is designed for professional enterprise use.

## User Preferences
Preferred communication style: Simple, everyday language.

## Recent Updates (Oct 30, 2025)

### Ticket Activity System Implementation (Complete)
**New Schema - ticket_activities table**:
- Complete activity tracking system with all interactions
- Fields: id, ticketId, userId, type, content, newStatus, newImportance, transferredTo, attachmentUrl, attachmentName, createdAt
- Activity types: reply, status_change, escalation, transfer, importance_change
- Supports file attachments (base64) with download functionality

**Activity Features**:
1. **Timeline View**: Chronological activity feed in ticket details dialog
2. **Response Types**:
   - رد / تعليق (Reply/Comment)
   - تغيير الحالة (Status Change)
   - تصعيد (Escalation)
   - تحويل (Transfer)
   - تغيير الأهمية (Importance Change)
3. **File Attachments**: Upload and download support for all activity types
4. **User Attribution**: Each activity links to user with name display
5. **Badge System**: Color-coded badges for activity types

**Advanced Filtering & Export**:
- Filter dialog with 6 criteria: status, importance, level, main team, date range, text search
- Real-time filter badge showing active filter count
- CSV export with all ticket fields and formatted data
- Maintains filter state during session

**Permission System Updates**:
- `canUserModifyTicket()`: Restricts ticket mutations to levels 3-4 only
- Allowed roles: "الرئيس التنفيذي", "مدير مكتب مشاريع نموذج الرعاية الصحية", project managers (levels 3-4)
- Backend validation on all activity creation endpoints
- Frontend UI disables/hides actions based on permissions

**Ticket System Core**:
**Schema Changes**:
- ✅ Added: mainTeam, subTeam, importance, attachmentUrl, attachmentName, escalatedAt, escalatedTo
- ❌ Removed: type, priority
- Status default changed to 'جديدة' (New in Arabic)
- dueDate is nullable (optional field)
- ticketNumber generation: timestamp + random (9 digits, format: TKT-XXXXXXXXX)

**Features**:
1. **Hierarchical Team Structure**: Cascading dropdowns (Level → Main Team → Sub Team)
2. **Importance System**: منخفضة, متوسطة, عالية, عاجلة (Low, Medium, High, Urgent)
3. **Attachment Support**: PDF and images (max 10MB), stored as base64 in database
4. **Color-Coded Badges**: Different colors for status and importance levels
5. **Ticket Detail View**: Full dialog with tabs (التفاصيل, سجل النشاط) and all information

**Technical Implementation**:
- Backend: IStorage interface extended with activity CRUD operations
- Frontend: Comprehensive ticket detail dialog with activity timeline
- Attachment handling with FileReader API and base64 encoding
- Enhanced table view with 10 columns including attachment download
- CSV export functionality with proper Arabic RTL formatting

**Bug Fixes Applied**:
- Fixed SelectItem empty value props (Radix UI requirement)
- Made dueDate nullable in schema and validation
- Replaced PostgreSQL sequence with timestamp+random for unique ticket numbers
- Added "الرئيس التنفيذي" to modification permissions

**Known Limitations**:
- Base64 storage may cause database bloat with large attachment volumes
- Consider migrating to object storage for production use at scale

**Testing Status**:
- ✅ End-to-end testing passed (ticket creation, activities, filtering, export)
- ✅ Permission system validated
- ✅ All CRUD operations working
- ✅ File attachments functional

## System Architecture

### Frontend Architecture
**Framework**: React with TypeScript, using Vite.
**UI Component System**: shadcn/ui (New York style) built on Radix UI, inspired by Linear's aesthetic for information density and professional appearance. Uses Tailwind CSS with custom design tokens.
**Routing**: Wouter for lightweight client-side routing with protected routes.
**State Management**: React Context API for global state; TanStack Query for server state, data fetching, and caching; React Hook Form with Zod for form validation.
**Styling Approach**: Tailwind CSS with custom color system (HSL/CSS variables), Linear-inspired spacing, custom border radius, and dark/light theme support.
**Typography**: Inter for primary text, JetBrains Mono for monospaced content, Noto Sans Arabic for RTL.
**Design Philosophy**: Focuses on information clarity, minimal clicks, scannable data, and seamless RTL support, prioritizing utility and efficiency.

### Backend Architecture
**Framework**: Express.js with TypeScript on Node.js.
**API Design**: RESTful API with JSON payloads, organized by resource type.
**Authentication & Authorization**: JWT for stateless authentication (localStorage, Authorization header), middleware-based route protection, bcryptjs for password hashing, 30-day token expiration.
**Storage Strategy**: PostgreSQL via Drizzle ORM, using a `DatabaseStorage` class implementing `IStorage` for abstraction.
**Data Models**: Strongly typed entities via Drizzle ORM for Users (role-based access, organizational hierarchy), Tickets (auto-generated numbers, workflow states), Tasks (progress, estimates), Challenges, and Documents (category, permissions).
**Organizational Hierarchy**: 4-level structure (Executive, Care Model, Healthcare Systems & Pathways, Hospital Offices) managed via `shared/organizationData.ts` with cascading relationships for user management.

### Data Storage Solutions
**Implementation**: PostgreSQL database with persistent storage via Drizzle ORM and Neon serverless PostgreSQL.
**Database Configuration**: Connection via `server/db.ts`, `DATABASE_URL` environment variable, automatic connection pooling.
**Database Schema**: Drizzle ORM schemas in `shared/schema.ts`, UUID primary keys, timestamp tracking, soft deletes, and file content storage as base64 in text fields.
**Migration Workflow**: `npm run db:push` for schema changes, automatic seeding of initial data.

## External Dependencies

### UI Component Libraries
*   Radix UI primitives (accordion, alert-dialog, avatar, checkbox, dialog, dropdown-menu, etc.)
*   cmdk for command palette
*   react-day-picker for date selection
*   class-variance-authority for component variant management

### Form & Validation
*   React Hook Form
*   Zod for schema validation
*   @hookform/resolvers for Zod integration

### Data Fetching
*   TanStack Query v5
*   Custom fetch wrapper

### Authentication
*   jsonwebtoken for JWT
*   bcryptjs for password hashing

### Database
*   Drizzle ORM
*   @neondatabase/serverless for PostgreSQL connectivity
*   drizzle-kit for migrations and schema management

### Build & Development
*   Vite for frontend bundling
*   esbuild for backend bundling
*   tsx for TypeScript execution in development

### Styling
*   Tailwind CSS v3
*   tailwind-merge and clsx for class name composition

### Utilities
*   date-fns for date manipulation
*   nanoid for unique ID generation
*   lucide-react for icons