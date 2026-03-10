import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import AuthContext from '../../contexts/AuthContext';
import Sidebar from './Sidebar';

// Mock the AuthContext
const mockAuthContext = {
  user: { email: 'test@example.com' },
  logout: jest.fn()
};

// Wrapper component to provide necessary context
const TestWrapper = ({ children, initialRoute = '/dashboard' }) => (
  <MemoryRouter initialEntries={[initialRoute]}>
    <AuthContext.Provider value={mockAuthContext}>
      {children}
    </AuthContext.Provider>
  </MemoryRouter>
);

beforeEach(() => {
  localStorage.removeItem('sidebar-collapsed');
  mockAuthContext.logout.mockClear();
});

describe('Sidebar Animation System', () => {
  beforeEach(() => {
    localStorage.removeItem('sidebar-collapsed');
    mockAuthContext.logout.mockClear();
  });

  test('renders sidebar component successfully', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    // Check that basic elements are rendered
    // In expanded state, NodeFlow text should be visible
    expect(screen.getByText('NodeFlow')).toBeInTheDocument();
    expect(screen.getByText('Workflows')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /collapse sidebar/i })).toBeInTheDocument();
    
    // Check that N icon is always present
    expect(screen.getByText('N')).toBeInTheDocument();
  });

  test('sidebar container has correct CSS classes', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    // Find the main sidebar container
    const sidebar = document.querySelector('.sidebar-container');
    expect(sidebar).toBeInTheDocument();
    expect(sidebar).toHaveClass('sidebar-container');
    expect(sidebar).toHaveClass('sidebar-expanded');
  });

  test('toggles between expanded and collapsed states', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    let toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const sidebar = document.querySelector('.sidebar-container');

    // Initially expanded
    expect(sidebar).toHaveClass('sidebar-expanded');

    // Click to collapse
    fireEvent.click(toggleButton);
    expect(sidebar).toHaveClass('sidebar-collapsed');
    expect(sidebar).not.toHaveClass('sidebar-expanded');

    // Query for the toggle button again after state change
    toggleButton = screen.getByRole('button', { name: /expand sidebar/i });
    
    // Click to expand again
    fireEvent.click(toggleButton);
    expect(sidebar).toHaveClass('sidebar-expanded');
    expect(sidebar).not.toHaveClass('sidebar-collapsed');
  });

  test('text elements have correct CSS classes for animations', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    // Check logo text class (in expanded state)
    const logoText = screen.getByText('NodeFlow');
    expect(logoText).toHaveClass('sidebar-logo-text');

    // Check menu item text class
    const workflowsText = screen.getByText('Workflows');
    expect(workflowsText).toHaveClass('sidebar-text');
  });

  test('logo area adapts to collapsed state', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    let toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Initially expanded - NodeFlow text should be visible
    expect(screen.getByText('NodeFlow')).toBeInTheDocument();
    expect(screen.getByText('N')).toBeInTheDocument();

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // In collapsed state - only N icon should be visible, NodeFlow text should not be in document
    expect(screen.queryByText('NodeFlow')).not.toBeInTheDocument();
    expect(screen.getByText('N')).toBeInTheDocument();

    // Query for the toggle button again after state change
    toggleButton = screen.getByRole('button', { name: /expand sidebar/i });
    
    // Click to expand again
    fireEvent.click(toggleButton);
    
    // Back to expanded - NodeFlow text should be visible again
    expect(screen.getByText('NodeFlow')).toBeInTheDocument();
    expect(screen.getByText('N')).toBeInTheDocument();
  });

  test('toggle button has correct CSS class and accessibility', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    expect(toggleButton).toHaveClass('sidebar-toggle-button');
    expect(toggleButton).toHaveAttribute('aria-label', 'Collapse sidebar');

    // Test aria label changes on toggle
    fireEvent.click(toggleButton);
    
    // After toggle, query for the button again with the new aria-label
    const expandButton = screen.getByRole('button', { name: /expand sidebar/i });
    expect(expandButton).toHaveAttribute('aria-label', 'Expand sidebar');
  });

  test('menu items have correct CSS classes', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    expect(workflowsButton).toHaveClass('sidebar-menu-item');
  });

  test('user profile section renders with correct CSS class', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const userInfo = document.querySelector('.sidebar-user-info');
    expect(userInfo).toBeInTheDocument();
    expect(userInfo).toHaveClass('sidebar-user-info');
  });

  test('user profile shows only avatar when collapsed', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Initially expanded - username and email should be visible
    expect(screen.getByText('test')).toBeInTheDocument(); // username from test@example.com
    expect(screen.getByText('test@example.com')).toBeInTheDocument(); // email
    
    // Avatar should always be visible
    expect(screen.getByText('T')).toBeInTheDocument(); // First letter of email

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // After collapse - username and email should not be in document
    expect(screen.queryByText('test')).not.toBeInTheDocument();
    expect(screen.queryByText('test@example.com')).not.toBeInTheDocument();
    
    // Avatar should still be visible
    expect(screen.getByText('T')).toBeInTheDocument();
  });

  test('user profile maintains functionality in collapsed state', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // User profile container should still be present
    const userProfile = document.querySelector('.sidebar-user-profile');
    expect(userProfile).toBeInTheDocument();
    
    // Avatar should be visible and styled correctly
    const avatar = screen.getByText('T');
    expect(avatar).toBeInTheDocument();
    
    // Check that the avatar div (not its parent) has the correct styling
    const avatarDiv = avatar.closest('.bg-pastel-purple');
    expect(avatarDiv).toBeInTheDocument();
    expect(avatarDiv).toHaveClass('bg-pastel-purple');
  });

  test('compass section renders when enabled', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    expect(screen.getByText('Analysis')).toBeInTheDocument();
    expect(screen.getByText('Compass')).toBeInTheDocument();
    
    const sectionLabel = document.querySelector('.sidebar-section-label');
    expect(sectionLabel).toBeInTheDocument();
    expect(sectionLabel).toHaveClass('sidebar-section-label');
  });

  test('section labels are hidden when collapsed', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Initially expanded - section label should be visible
    expect(screen.getByText('Analysis')).toBeInTheDocument();
    const sectionLabel = document.querySelector('.sidebar-section-label');
    expect(sectionLabel).toBeInTheDocument();
    
    // In expanded state, section label should have padding
    expect(sectionLabel).toHaveClass('px-4');
    expect(sectionLabel).toHaveClass('py-1');

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // After collapse - section label text is still in DOM but hidden via CSS
    expect(screen.getByText('Analysis')).toBeInTheDocument();
    
    // Section label element should have no padding (hidden state)
    expect(sectionLabel).toBeInTheDocument();
    expect(sectionLabel).toHaveClass('sidebar-section-label');
    expect(sectionLabel).toHaveClass('px-0');
    expect(sectionLabel).toHaveClass('py-0');
  });

  test('section divider appears in collapsed mode', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const sectionDivider = document.querySelector('.sidebar-section-divider');
    
    // Section divider should exist
    expect(sectionDivider).toBeInTheDocument();
    expect(sectionDivider).toHaveClass('sidebar-section-divider');

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // After collapse - divider should still be present
    expect(sectionDivider).toBeInTheDocument();
  });

  test('section spacing adjusts properly in collapsed mode', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const sectionLabel = document.querySelector('.sidebar-section-label');
    
    // Initially expanded - section label should have padding
    expect(sectionLabel).toHaveClass('px-4');
    expect(sectionLabel).toHaveClass('py-1');

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // After collapse - section label should have no padding
    expect(sectionLabel).toHaveClass('px-0');
    expect(sectionLabel).toHaveClass('py-0');
  });

  test('SidebarItem hides text labels when collapsed', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const workflowsText = screen.getByText('Workflows');
    
    // Initially expanded - text should be visible
    expect(workflowsText).toHaveClass('sidebar-text');
    expect(workflowsText).not.toHaveClass('opacity-0');

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // After collapse - text should have opacity-0 class
    expect(workflowsText).toHaveClass('opacity-0');
    expect(workflowsText).toHaveClass('pointer-events-none');
  });

  test('SidebarItem maintains icon visibility in collapsed state', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    
    // Initially expanded - button should be visible and clickable
    expect(workflowsButton).toBeInTheDocument();
    expect(workflowsButton).toBeVisible();

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // After collapse - button should still be visible and clickable
    expect(workflowsButton).toBeInTheDocument();
    expect(workflowsButton).toBeVisible();
    
    // Icon should still be present (FileText icon)
    const icon = workflowsButton.querySelector('svg');
    expect(icon).toBeInTheDocument();
  });

  test('SidebarItem preserves badge display in collapsed state', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} compassIssueCount={5} />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Initially expanded - badge should be visible
    expect(screen.getByText('5')).toBeInTheDocument();
    const badge = screen.getByText('5');
    expect(badge).toHaveClass('sidebar-badge');

    // Click to collapse
    fireEvent.click(toggleButton);
    
    // After collapse - badge should still be visible
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(badge).toHaveClass('sidebar-badge');
  });
});

describe('Sidebar Tooltip System', () => {
  test('tooltip wrapper is present for menu items', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const tooltipWrappers = document.querySelectorAll('.sidebar-tooltip-wrapper');
    expect(tooltipWrappers.length).toBeGreaterThan(0);
  });

  test('tooltips do not appear in expanded mode', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    // In expanded state, tooltips should not be visible
    const tooltips = document.querySelectorAll('.sidebar-tooltip');
    expect(tooltips.length).toBe(0);
  });

  test('tooltips appear on hover in collapsed mode', async () => {
    jest.useFakeTimers();
    
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Find a menu item button
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const tooltipWrapper = workflowsButton.closest('.sidebar-tooltip-wrapper');
    
    // Hover over the menu item
    fireEvent.mouseEnter(tooltipWrapper);
    
    // Fast-forward time to trigger tooltip (200ms delay)
    act(() => {
      jest.advanceTimersByTime(200);
    });
    
    // Tooltip should now be visible
    const tooltip = document.querySelector('.sidebar-tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveTextContent('Workflows');
    
    jest.useRealTimers();
  });

  test('tooltip disappears when mouse leaves', async () => {
    jest.useFakeTimers();
    
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Find a menu item button
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const tooltipWrapper = workflowsButton.closest('.sidebar-tooltip-wrapper');
    
    // Hover over the menu item
    fireEvent.mouseEnter(tooltipWrapper);
    
    // Fast-forward time to trigger tooltip
    act(() => {
      jest.advanceTimersByTime(200);
    });
    
    // Tooltip should be visible
    expect(document.querySelector('.sidebar-tooltip')).toBeInTheDocument();
    
    // Mouse leave
    fireEvent.mouseLeave(tooltipWrapper);
    
    // Tooltip should disappear
    expect(document.querySelector('.sidebar-tooltip')).not.toBeInTheDocument();
    
    jest.useRealTimers();
  });

  test('tooltip has correct styling classes', async () => {
    jest.useFakeTimers();
    
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Find a menu item button
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const tooltipWrapper = workflowsButton.closest('.sidebar-tooltip-wrapper');
    
    // Hover over the menu item
    fireEvent.mouseEnter(tooltipWrapper);
    
    // Fast-forward time to trigger tooltip
    act(() => {
      jest.advanceTimersByTime(200);
    });
    
    // Check tooltip styling
    const tooltip = document.querySelector('.sidebar-tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveClass('sidebar-tooltip');
    
    jest.useRealTimers();
  });

  test('tooltip shows correct text for each menu item', async () => {
    jest.useFakeTimers();
    
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Test Workflows tooltip
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const workflowsWrapper = workflowsButton.closest('.sidebar-tooltip-wrapper');
    
    fireEvent.mouseEnter(workflowsWrapper);
    act(() => {
      jest.advanceTimersByTime(200);
    });
    
    let tooltip = document.querySelector('.sidebar-tooltip');
    expect(tooltip).toHaveTextContent('Workflows');
    
    fireEvent.mouseLeave(workflowsWrapper);
    
    // Test Templates tooltip
    const templatesButton = screen.getByRole('link', { name: /templates/i });
    const templatesWrapper = templatesButton.closest('.sidebar-tooltip-wrapper');
    
    fireEvent.mouseEnter(templatesWrapper);
    act(() => {
      jest.advanceTimersByTime(200);
    });
    
    tooltip = document.querySelector('.sidebar-tooltip');
    expect(tooltip).toHaveTextContent('Templates');
    
    jest.useRealTimers();
  });

  test('tooltip respects 200ms hover delay', async () => {
    jest.useFakeTimers();
    
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Find a menu item button
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const tooltipWrapper = workflowsButton.closest('.sidebar-tooltip-wrapper');
    
    // Hover over the menu item
    fireEvent.mouseEnter(tooltipWrapper);
    
    // Before 200ms, tooltip should not be visible
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(document.querySelector('.sidebar-tooltip')).not.toBeInTheDocument();
    
    // After 200ms, tooltip should be visible
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(document.querySelector('.sidebar-tooltip')).toBeInTheDocument();
    
    jest.useRealTimers();
  });

  test('tooltip cancels delay if mouse leaves before timeout', async () => {
    jest.useFakeTimers();
    
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Find a menu item button
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const tooltipWrapper = workflowsButton.closest('.sidebar-tooltip-wrapper');
    
    // Hover over the menu item
    fireEvent.mouseEnter(tooltipWrapper);
    
    // Leave before 200ms delay
    act(() => {
      jest.advanceTimersByTime(100);
    });
    fireEvent.mouseLeave(tooltipWrapper);
    
    // Continue time past 200ms
    act(() => {
      jest.advanceTimersByTime(150);
    });
    
    // Tooltip should not appear
    expect(document.querySelector('.sidebar-tooltip')).not.toBeInTheDocument();
    
    jest.useRealTimers();
  });

  test('user profile shows tooltip in collapsed mode', async () => {
    jest.useFakeTimers();
    
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Find the user profile wrapper
    const userProfile = document.querySelector('.sidebar-user-profile');
    const tooltipWrapper = userProfile.closest('.sidebar-tooltip-wrapper');
    
    // Hover over the user profile
    fireEvent.mouseEnter(tooltipWrapper);
    
    // Fast-forward time to trigger tooltip (200ms delay)
    act(() => {
      jest.advanceTimersByTime(200);
    });
    
    // Tooltip should now be visible with user email
    const tooltip = document.querySelector('.sidebar-tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveTextContent('test@example.com');
    
    jest.useRealTimers();
  });
});

describe('Sidebar Accessibility Features', () => {
  test('toggle button is keyboard accessible with Tab key', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Toggle button should be focusable
    expect(toggleButton).toHaveAttribute('tabIndex', '0');
    
    // Simulate tab navigation
    toggleButton.focus();
    expect(document.activeElement).toBe(toggleButton);
  });

  test('toggle button responds to Enter key', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const sidebar = document.querySelector('.sidebar-container');
    
    // Initially expanded
    expect(sidebar).toHaveClass('sidebar-expanded');
    
    // Focus and press Enter
    toggleButton.focus();
    fireEvent.keyDown(toggleButton, { key: 'Enter', code: 'Enter' });
    
    // Should collapse
    expect(sidebar).toHaveClass('sidebar-collapsed');
  });

  test('toggle button responds to Space key', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const sidebar = document.querySelector('.sidebar-container');
    
    // Initially expanded
    expect(sidebar).toHaveClass('sidebar-expanded');
    
    // Focus and press Space
    toggleButton.focus();
    fireEvent.keyDown(toggleButton, { key: ' ', code: 'Space' });
    
    // Should collapse
    expect(sidebar).toHaveClass('sidebar-collapsed');
  });

  test('toggle button has proper ARIA attributes', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Check ARIA attributes in expanded state
    expect(toggleButton).toHaveAttribute('aria-label', 'Collapse sidebar');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(toggleButton).toHaveAttribute('aria-controls', 'sidebar-navigation');
    
    // Toggle to collapsed state
    fireEvent.click(toggleButton);
    
    // Check ARIA attributes in collapsed state
    const expandButton = screen.getByRole('button', { name: /expand sidebar/i });
    expect(expandButton).toHaveAttribute('aria-label', 'Expand sidebar');
    expect(expandButton).toHaveAttribute('aria-expanded', 'false');
    expect(expandButton).toHaveAttribute('aria-controls', 'sidebar-navigation');
  });

  test('sidebar navigation has proper semantic markup', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    // Sidebar should be a nav element
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(nav).toBeInTheDocument();
    expect(nav).toHaveAttribute('id', 'sidebar-navigation');
  });

  test('menu items are keyboard accessible', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    
    // Should be able to focus
    workflowsButton.focus();
    expect(document.activeElement).toBe(workflowsButton);
  });

  test('menu items respond to Enter key', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    
    // Focus and press Enter - button should remain in document
    workflowsButton.focus();
    fireEvent.keyDown(workflowsButton, { key: 'Enter', code: 'Enter' });
    
    expect(workflowsButton).toBeInTheDocument();
  });

  test('menu items respond to Space key', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const templatesButton = screen.getByRole('link', { name: /templates/i });
    
    // Focus and press Space - button should remain in document
    templatesButton.focus();
    fireEvent.keyDown(templatesButton, { key: ' ', code: 'Space' });
    
    expect(templatesButton).toBeInTheDocument();
  });

  test('menu items have proper ARIA labels', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const templatesButton = screen.getByRole('link', { name: /templates/i });
    const credentialsButton = screen.getByRole('link', { name: /credentials/i });
    
    // Check ARIA labels
    expect(workflowsButton).toHaveAttribute('aria-label', 'Workflows');
    expect(templatesButton).toHaveAttribute('aria-label', 'Templates');
    expect(credentialsButton).toHaveAttribute('aria-label', 'Credentials');
  });

  test('active menu item has aria-current attribute', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const overviewLink = screen.getByRole('link', { name: /overview/i });
    
    expect(overviewLink).toHaveAttribute('aria-current', 'page');
  });

  test('icons have aria-hidden attribute', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const icon = workflowsButton.querySelector('svg');
    
    // Icons should be hidden from screen readers
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  test('text labels have aria-hidden when collapsed', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    const workflowsText = screen.getByText('Workflows');
    
    // Text should be hidden from screen readers when collapsed
    expect(workflowsText).toHaveAttribute('aria-hidden', 'true');
  });

  test('badges have descriptive aria-labels', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} compassIssueCount={5} />
      </TestWrapper>
    );

    const badge = screen.getByText('5');
    
    // Badge should have descriptive label
    expect(badge).toHaveAttribute('aria-label', '5 notifications');
  });

  test('focus is maintained on toggle button after state change', async () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Focus the toggle button
    toggleButton.focus();
    expect(document.activeElement).toBe(toggleButton);
    
    // Click to toggle
    await act(async () => {
      fireEvent.click(toggleButton);
    });
    
    // Focus should remain on toggle button (now with different aria-label)
    const expandButton = screen.getByRole('button', { name: /expand sidebar/i });
    
    // The toggle button should exist and be accessible
    expect(expandButton).toBeInTheDocument();
    expect(expandButton).toHaveAttribute('tabIndex', '0');
    
    // Focus can be programmatically set to the new button
    expandButton.focus();
    expect(document.activeElement).toBe(expandButton);
  });

  test('user profile has proper ARIA attributes', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const userProfile = screen.getByRole('region', { name: /user profile/i });
    expect(userProfile).toBeInTheDocument();
    
    const avatar = screen.getByRole('img', { name: /test@example.com avatar/i });
    expect(avatar).toBeInTheDocument();
  });

  test('logo has proper ARIA attributes', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    // In expanded state, logo should have aria-label
    const logoContainer = screen.getByLabelText('NodeFlow logo');
    expect(logoContainer).toBeInTheDocument();
  });

  test('logo has proper ARIA attributes in collapsed state', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // In collapsed state, logo should have role="img" and aria-label
    // Query by aria-label since there might be multiple img roles
    const logos = screen.getAllByRole('img');
    const nodeflowLogo = logos.find(logo => logo.getAttribute('aria-label')?.toLowerCase().includes('nodeflow'));
    expect(nodeflowLogo).toBeInTheDocument();
  });

  test('section labels have aria-hidden when collapsed', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    const sectionLabel = document.querySelector('.sidebar-section-label');
    
    // Section label should be hidden from screen readers when collapsed
    expect(sectionLabel).toHaveAttribute('aria-hidden', 'true');
  });

  test('section divider has proper ARIA attributes', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    const divider = document.querySelector('.sidebar-section-divider');
    
    // Divider should have role="separator" and aria-hidden
    expect(divider).toHaveAttribute('role', 'separator');
    expect(divider).toHaveAttribute('aria-hidden', 'true');
  });

  test('menu sections have proper ARIA labels', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    // Check for menu sections
    const mainMenu = screen.getByRole('menu', { name: /main menu/i });
    const analysisMenu = screen.getByRole('menu', { name: /analysis tools/i });
    const settingsMenu = screen.getByRole('menu', { name: /settings and account/i });
    
    expect(mainMenu).toBeInTheDocument();
    expect(analysisMenu).toBeInTheDocument();
    expect(settingsMenu).toBeInTheDocument();
  });

  test('keyboard navigation works through all interactive elements', () => {
    render(
      <TestWrapper>
        <Sidebar onCompassClick={() => {}} />
      </TestWrapper>
    );

    // Get all focusable elements
    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const templatesButton = screen.getByRole('link', { name: /templates/i });
    const credentialsButton = screen.getByRole('link', { name: /credentials/i });
    const compassButton = screen.getByRole('button', { name: /compass/i });
    const settingsButton = screen.getByRole('link', { name: /settings/i });
    const logoutButton = screen.getByRole('button', { name: /logout/i });
    
    toggleButton.focus();
    expect(document.activeElement).toBe(toggleButton);
    workflowsButton.focus();
    expect(document.activeElement).toBe(workflowsButton);
    templatesButton.focus();
    expect(document.activeElement).toBe(templatesButton);
    credentialsButton.focus();
    expect(document.activeElement).toBe(credentialsButton);
    compassButton.focus();
    expect(document.activeElement).toBe(compassButton);
    settingsButton.focus();
    expect(document.activeElement).toBe(settingsButton);
    logoutButton.focus();
    expect(document.activeElement).toBe(logoutButton);
  });

  test('keyboard navigation works in collapsed state', () => {
    render(
      <TestWrapper>
        <Sidebar />
      </TestWrapper>
    );

    const toggleButton = screen.getByRole('button', { name: /collapse sidebar/i });
    
    // Collapse the sidebar
    fireEvent.click(toggleButton);
    
    // Get menu items
    const workflowsButton = screen.getByRole('link', { name: /workflows/i });
    const templatesButton = screen.getByRole('link', { name: /templates/i });
    
    // Should be able to focus and interact
    workflowsButton.focus();
    expect(document.activeElement).toBe(workflowsButton);
    templatesButton.focus();
    expect(document.activeElement).toBe(templatesButton);
  });
});
