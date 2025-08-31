# Agentforce Builder Layout Design Guide

## Overview
This document outlines the flexbox layout structure and design principles used in the Agentforce Builder application. The layout follows a hierarchical structure with fixed headers/footers and stretchable content areas.

## Layout Hierarchy

### 1. Root Container (`.agentforce-builder`)
- **Type**: Flex column container
- **Height**: 100vh (full viewport height)
- **Overflow**: Hidden (prevents scrollbars on body)
- **Purpose**: Main application container

### 2. Fixed Header (`.builder-header`)
- **Type**: Fixed height header
- **Height**: 50px (fixed)
- **Flex-shrink**: 0 (prevents shrinking)
- **Purpose**: Application title and navigation

### 3. Fixed Toolbar (`.builder-toolbar`)
- **Type**: Fixed height toolbar
- **Height**: 49px (fixed)
- **Flex-shrink**: 0 (prevents shrinking)
- **Purpose**: Action buttons and save status

### 4. Main Content Area (`.main-content`)
- **Type**: Flex row container (stretches to fill remaining space)
- **Flex**: 1 (takes remaining space)
- **Min-height**: 0 (allows shrinking)
- **Purpose**: Contains file explorer, editor area, and assistant

#### 4.1 Fixed File Explorer (`.file-tree`)
- **Type**: Fixed width sidebar
- **Width**: 240px (fixed)
- **Min-width**: 240px
- **Flex-shrink**: 0 (prevents shrinking)
- **Purpose**: File navigation panel

##### 4.1.1 File Tree Structure
- **Header** (`.file-tree-header`): Fixed height (52px), flex-shrink: 0
- **Search** (`.file-tree-search`): Fixed height, flex-shrink: 0
- **Content** (`.file-tree-content`): Flex: 1, scrollable, min-height: 0

#### 4.2 Tabbed Content Area (`.editor-area`)
- **Type**: Flex column container (stretches to fill remaining space)
- **Flex**: 1 (takes remaining space)
- **Min-width**: 0, min-height: 0 (allows shrinking)
- **Purpose**: Contains tabs and content

##### 4.2.1 Fixed Tab Bar (`.editor-tabs`)
- **Type**: Fixed height tab bar
- **Height**: 52px (fixed)
- **Flex-shrink**: 0 (prevents shrinking)
- **Purpose**: Tab navigation

##### 4.2.2 Tab Content Area (`.editor-content`)
- **Type**: Flex container (stretches to fill remaining space)
- **Flex**: 1 (takes remaining space)
- **Min-height**: 0 (allows shrinking)
- **Purpose**: Contains active tab content

###### 4.2.2.1 Simulator Content (`.simulator-content`)
- **Type**: Flex column container (when active)
- **Flex**: 1 (takes remaining space)
- **Min-height**: 0 (allows shrinking)
- **Purpose**: Simulator interface

####### 4.2.2.1.1 Simulator Container (`.simulator-container`)
- **Type**: Flex column container
- **Height**: 100%
- **Min-height**: 0 (allows shrinking)
- **Purpose**: Simulator layout wrapper

####### 4.2.2.1.2 Simulator Panels (`.simulator-panels`)
- **Type**: Flex row container
- **Flex**: 1 (takes remaining space)
- **Min-height**: 0 (allows shrinking)
- **Purpose**: Horizontal panel layout

####### 4.2.2.1.3 Simulator Panel (`.simulator-panel`)
- **Type**: Flex column container
- **Flex**: 1 (equal width panels)
- **Min-width**: 0, min-height: 0 (allows shrinking)
- **Purpose**: Individual panel container

######## 4.2.2.1.3.1 Panel Header (`.panel-header`)
- **Type**: Fixed height header
- **Flex-shrink**: 0 (prevents shrinking)
- **Purpose**: Panel title and controls

######## 4.2.2.1.3.2 Panel Content (`.panel-content`)
- **Type**: Scrollable content area
- **Flex**: 1 (takes remaining space)
- **Min-height**: 0 (allows shrinking)
- **Overflow-y**: Auto (scrollable)
- **Purpose**: Panel content with scrolling

#### 4.3 Fixed AI Assistant (`.ai-assistant`)
- **Type**: Fixed width sidebar
- **Width**: 400px (fixed)
- **Min-width**: 400px
- **Flex-shrink**: 0 (prevents shrinking)
- **Purpose**: AI assistant panel

##### 4.3.1 Assistant Structure
- **Header** (`.assistant-header`): Fixed height (52px), flex-shrink: 0
- **Content** (`.assistant-content`): Flex: 1, scrollable, min-height: 0
- **Composer** (`.assistant-composer`): Fixed height, flex-shrink: 0

## Design Principles

### 1. Single Source of Truth
- Each layout component has a single, well-defined purpose
- No duplicate layout logic across components
- Clear separation of concerns

### 2. Fixed vs. Flexible Elements
- **Fixed elements**: Headers, footers, sidebars (flex-shrink: 0)
- **Flexible elements**: Content areas (flex: 1, min-height: 0)
- **Scrollable elements**: Content containers (overflow-y: auto)

### 3. Proper Flex Shrinking
- All flex containers that need to shrink have `min-height: 0` or `min-width: 0`
- This prevents flex items from maintaining their content size when space is limited

### 4. Overflow Management
- Root container prevents body overflow
- Individual scrollable areas handle their own overflow
- No nested scrollable areas unless necessary

### 5. Responsive Considerations
- Fixed widths for sidebars ensure consistent layout
- Flexible content areas adapt to available space
- Toggle functionality for sidebars maintains layout integrity

## Common Patterns

### Panel Layout Pattern
```css
.panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
}

.panel-header {
    flex-shrink: 0;
    /* Fixed height */
}

.panel-content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
}

.panel-footer {
    flex-shrink: 0;
    /* Fixed height */
}
```

### Sidebar Layout Pattern
```css
.sidebar {
    width: 240px;
    min-width: 240px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
}
```

### Content Area Pattern
```css
.content-area {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
}
```

## Maintenance Guidelines

### When Adding New Components
1. Determine if it's fixed or flexible
2. Apply appropriate flex properties
3. Ensure proper overflow handling
4. Test with different content sizes

### When Modifying Layout
1. Maintain the hierarchical structure
2. Preserve fixed vs. flexible relationships
3. Update flex properties consistently
4. Test responsive behavior

### Performance Considerations
1. Use `transform` for animations instead of layout properties
2. Minimize layout recalculations
3. Use `will-change` sparingly and only when needed
4. Consider using CSS Grid for complex layouts

## Troubleshooting

### Common Issues
1. **Content not scrolling**: Missing `overflow-y: auto` or `min-height: 0`
2. **Layout breaking**: Missing `flex-shrink: 0` on fixed elements
3. **Uneven panels**: Missing `flex: 1` on flexible elements
4. **Overflow issues**: Missing `overflow: hidden` on containers

### Debug Tools
1. Browser DevTools Flexbox inspector
2. CSS Grid inspector for grid layouts
3. Layout debugging with colored borders
4. Performance profiling for layout thrashing

This design guide ensures consistent, maintainable, and performant layouts throughout the application.
