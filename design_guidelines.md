# Moc PMO Hub v2 - Design Guidelines

## Design Approach

**Selected Framework**: Design System Approach - Linear-inspired productivity interface
**Justification**: PMO Hub is a utility-focused, information-dense enterprise application where efficiency, clarity, and data visualization are paramount. Drawing from Linear's exceptional information architecture combined with modern productivity tool patterns.

**Core Principles**:
- Information clarity over decoration
- Efficient workflows and minimal clicks
- Professional enterprise aesthetic
- Seamless RTL/Arabic language support
- Data-dense yet scannable layouts

---

## Typography System

**Font Stack**:
- **Primary**: Inter (via Google Fonts CDN) - Clean, professional, excellent at small sizes
- **Monospace**: JetBrains Mono - For ticket IDs, timestamps, technical data
- **Arabic**: Include Noto Sans Arabic for RTL support

**Hierarchy**:
- **H1 (Page Titles)**: 2.5rem (40px), font-weight 700, letter-spacing -0.02em
- **H2 (Section Headers)**: 1.875rem (30px), font-weight 600, letter-spacing -0.01em
- **H3 (Card Headers)**: 1.25rem (20px), font-weight 600
- **Body Large**: 1rem (16px), font-weight 400, line-height 1.6
- **Body Small**: 0.875rem (14px), font-weight 400, line-height 1.5
- **Caption/Meta**: 0.75rem (12px), font-weight 500, letter-spacing 0.02em, uppercase

---

## Layout System

**Spacing Primitives**: Tailwind units of 1, 2, 4, 6, 8, 12, 16
- Micro spacing (gaps, padding): 2, 4
- Component spacing: 6, 8
- Section spacing: 12, 16
- Page margins: 6 (mobile), 8 (tablet), 12 (desktop)

**Grid Structure**:
- **Sidebar Navigation**: Fixed width 256px (w-64) on desktop, collapsible to 64px icon-only
- **Main Content**: flex-1 with max-width constraints per view
- **Detail Panels**: Sliding right panel 480px (w-120) for task/ticket details

**Container Widths**:
- Dashboard cards: max-w-7xl
- Forms: max-w-2xl centered
- Data tables: Full width with horizontal scroll on mobile
- List views: max-w-6xl

---

## Component Library

### Navigation
**Top Bar** (h-16, fixed):
- Logo/app name (left/right for RTL)
- Global search bar (center, max-w-xl)
- Notifications icon + user dropdown (right/left for RTL)
- Breadcrumb navigation below (h-10)

**Sidebar** (full height):
- Module icons + labels (Dashboard, Tickets, Tasks, Challenges, Documents, Reports, Users)
- Active state: subtle background fill + accent border-l-2
- Icon size: 20px, spacing between items: 2
- Collapsible with smooth transition (200ms)

### Dashboard Cards
**Metric Cards** (grid-cols-1 md:grid-cols-2 lg:grid-cols-4):
- Compact height: 120px
- Large number display (text-3xl font-bold)
- Small label (text-sm)
- Subtle icon (opacity-20, absolute positioned)
- Micro trend indicator (text-xs, up/down arrow)

**Activity Feed Card**:
- Single column, max-h-96 with overflow-y-auto
- Each item: flex layout, 12px vertical padding
- Avatar (h-8 w-8) + content + timestamp
- Hover state with subtle background

**Quick Stats Grid**:
- 3-column layout (grid-cols-3)
- Each stat: text-center, py-6
- Number (text-2xl font-semibold) above label

### Data Tables
**Structure**:
- Sticky header (bg-background, z-10)
- Row height: 56px
- Hover: subtle background change
- Alternating row backgrounds for density
- Column padding: px-6 py-4

**Columns**:
- ID/Number: Monospace font, w-24
- Status: Badge component, w-32
- Priority: Icon + text, w-28
- Assignee: Avatar + name, flex-1
- Date: Text-sm muted, w-36
- Actions: Icon buttons, w-20

### Forms
**Input Fields**:
- Height: 40px (h-10)
- Padding: px-3 py-2
- Border: 1px solid, rounded-md (rounded-md = 6px)
- Focus state: 2px border, no outline
- Label: text-sm font-medium, mb-1.5
- Helper text: text-xs, mt-1

**Form Layouts**:
- Two-column on desktop (grid-cols-2 gap-6)
- Single column on mobile
- Section grouping with mb-8
- Submit button: h-10, px-8, right-aligned (left for RTL)

### Status Badges
**Sizes**: 
- Small: px-2 py-0.5, text-xs
- Medium: px-3 py-1, text-sm
- Rounded: rounded-full

**States**: New, In Progress, Blocked, Completed, Overdue
- Each with semantic treatment (icon + text)

### Modals/Dialogs
**Overlay**: Fixed, inset-0, backdrop-blur-sm
**Content**: 
- Width: max-w-2xl (forms), max-w-4xl (detailed views)
- Padding: p-6
- Rounded: rounded-lg (8px)
- Header: h-14, border-b, flex items-center justify-between
- Body: py-6, max-h-96 overflow-y-auto
- Footer: h-16, border-t, flex justify-end gap-3

### Detail Panels (Slide-over)
**Structure**:
- Slides from right (left for RTL)
- Full height, w-120 (480px)
- Header: h-16, sticky
- Content: Scrollable with sections
- Close button: Top-right corner (top-left RTL)

---

## RTL Support Implementation

**Critical RTL Considerations**:
- Use Tailwind's RTL variants: `rtl:` prefix
- Navigation: Sidebar left → right, icons mirror
- Text alignment: `text-right` for Arabic
- Padding/margin: Use `ps-` and `pe-` (start/end) instead of `pl-`/`pr-`
- Flexbox: Maintain `flex-row-reverse` for RTL layouts
- Icons: Directional icons (arrows, chevrons) need mirroring

---

## Responsive Breakpoints

- **Mobile**: < 768px (md) - Single column, hamburger menu, stacked cards
- **Tablet**: 768px - 1024px - Two-column grids, sidebar persistent
- **Desktop**: > 1024px (lg) - Multi-column, full feature set

**Mobile-First Approach**:
- Stack all grid layouts to single column
- Hide sidebar, show mobile drawer
- Reduce padding (p-4 instead of p-8)
- Simplify tables to card-based lists

---

## Animations

**Use Sparingly**:
- Page transitions: 150ms fade
- Dropdown menus: 100ms slide-down
- Modal overlay: 200ms fade-in
- Sidebar toggle: 200ms width transition
- Hover states: 100ms background transition

**No Animations On**:
- Table sorting/filtering
- Form validation states
- Loading spinners (use static state)

---

## Images

**Dashboard Hero/Welcome Section**:
- Small welcome banner: h-32, full-width
- Abstract geometric pattern or office workspace photo
- Text overlay with greeting + quick action buttons
- Blurred background behind text/buttons for readability

**Empty States**:
- Illustration placeholders (400x300px) for empty lists
- Centered with "No items yet" messaging

**User Avatars**:
- Circular, sizes: h-8 (lists), h-10 (forms), h-16 (profiles)
- Fallback: Initials with generated background

**No large hero images needed** - This is a productivity app focused on data density.

---

## Accessibility

- All interactive elements: min-height 44px (touch target)
- Form labels: Explicit association with inputs
- Focus indicators: 2px solid border on all focusable elements
- Skip to main content link
- ARIA labels for icon-only buttons
- Keyboard navigation: Tab order logical, Escape closes modals
- Screen reader: Status announcements on CRUD operations