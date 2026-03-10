import { useContext, useState, useRef, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import AuthContext from '../../contexts/AuthContext';
import {
    FileText,
    LogOut,
    Compass,
    Settings as SettingsIcon,
    Key,
    Grid,
    ChevronLeft,
    ChevronRight,
    Home,
    Shield,
    Clock
} from 'lucide-react';
import { useOptimisticData } from '../../hooks/useOptimisticData';
import { api } from '../../utils/api';
import './Sidebar.css';


const SidebarToggle = ({ isCollapsed, onClick, toggleRef }) => {
    const handleKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
        }
    };

    return (
        <button
            ref={toggleRef}
            onClick={onClick}
            onKeyDown={handleKeyDown}
            className="sidebar-toggle-button p-1.5 rounded-lg hover:bg-white/20 text-muted-foreground hover:text-foreground group"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed}
            aria-controls="sidebar-navigation"
            tabIndex={0}
        >
            {isCollapsed ? (
                <ChevronRight size={16} className="transition-transform duration-150 group-hover:scale-110" />
            ) : (
                <ChevronLeft size={16} className="transition-transform duration-150 group-hover:scale-110" />
            )}
        </button>
    );
};

const SidebarTooltip = ({ text, children, show }) => {
    const [isVisible, setIsVisible] = useState(false);
    const timeoutRef = useRef(null);

    const handleMouseEnter = () => {
        if (show) {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
            timeoutRef.current = setTimeout(() => {
                setIsVisible(true);
            }, 200);
        }
    };

    const handleMouseLeave = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
        setIsVisible(false);
    };

    return (
        <div
            className="sidebar-tooltip-wrapper relative"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            {children}
            {show && isVisible && (
                <div className="sidebar-tooltip">
                    {text}
                </div>
            )}
        </div>
    );
};

const SidebarItem = ({ icon: Icon, label, active, onClick, to, badge, badgeColor = 'bg-red-500', isCollapsed = false }) => {
    const handleKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (onClick) onClick();
        }
    };

    const baseClasses = 'sidebar-menu-item w-full flex items-center py-2 rounded-lg group relative transition-all';
    const spacingClasses = isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3';
    const stateClasses = active
        ? 'bg-white text-primary shadow-sm'
        : 'text-muted-foreground hover:bg-white/50 hover:text-foreground';

    const className = `${baseClasses} ${spacingClasses} ${stateClasses}`;

    const iconClasses = `flex-shrink-0 ${active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}`;
    const textClasses = `sidebar-text font-medium text-xs ${isCollapsed ? 'opacity-0 pointer-events-none w-0' : 'opacity-100'}`;
    const badgePositionClasses = isCollapsed ? 'right-1 top-1' : 'right-2 top-1/2 -translate-y-1/2';
    const badgeClasses = `sidebar-badge absolute min-w-[18px] h-[18px] px-1 ${badgeColor} text-white text-[10px] font-bold rounded-full flex items-center justify-center ${badgePositionClasses}`;

    const content = (
        <>
            <Icon size={16} className={iconClasses} aria-hidden="true" />
            <span className={textClasses} aria-hidden={isCollapsed}>
                {label}
            </span>
            {badge !== undefined && badge > 0 && (
                <span
                    className={badgeClasses}
                    aria-label={`${badge} notifications`}
                >
                    {badge > 99 ? '99+' : badge}
                </span>
            )}
        </>
    );

    return (
        <SidebarTooltip text={label} show={isCollapsed}>
            {to ? (
                <Link
                    to={to}
                    className={className}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}

                >
                    {content}
                </Link>
            ) : (
                <button
                    onClick={onClick}
                    onKeyDown={handleKeyDown}
                    className={className}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    tabIndex={0}

                >
                    {content}
                </button>
            )}
        </SidebarTooltip>
    );
};

function Sidebar({ className = '', compassIssueCount = 0, onCompassClick, onSidebarToggle }) {
    const { user, logout } = useContext(AuthContext);
    const location = useLocation();


    const [isCollapsed, setIsCollapsed] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('sidebar-collapsed');
            return saved ? JSON.parse(saved) : false;
        }
        return false;
    });

    const { data: settings } = useOptimisticData('user-settings', async () => {
        try {
            return await api.settings.get();
        } catch (err) {
            return null;
        }
    });

    const toggleButtonRef = useRef(null);

    const toggleSidebar = () => {
        const newState = !isCollapsed;
        setIsCollapsed(newState);
        localStorage.setItem('sidebar-collapsed', JSON.stringify(newState));
        if (onSidebarToggle) {
            onSidebarToggle(newState);
        }
    };

    useEffect(() => {
        if (toggleButtonRef.current && document.activeElement === toggleButtonRef.current) {
            toggleButtonRef.current.focus();
        }
    }, [isCollapsed]);

    const isOverviewActive = location.pathname === '/dashboard';
    const isWorkflowsActive = location.pathname.includes('/workflows');
    const isCredentialsActive = location.pathname === '/credentials';
    const isTemplatesActive = location.pathname === '/templates';
    const isSettingsActive = location.pathname === '/settings';
    const isSchedulerActive = location.pathname === '/scheduler';

    const containerClasses = `sidebar-container ${isCollapsed ? 'sidebar-collapsed' : 'sidebar-expanded'} flex flex-col gap-6 p-4 h-full ${className}`;
    const logoContainerClasses = `px-4 py-2 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`;
    const sectionLabelClasses = `sidebar-section-label ${isCollapsed ? 'px-0 py-0' : 'px-4 py-1'}`;
    const userProfileClasses = `sidebar-user-profile mt-4 p-3 bg-white rounded-3xl flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'} shadow-sm border border-border/50`;
    const userAvatarLabel = `${user?.email || 'User'} avatar`;

    return (
        <nav
            id="sidebar-navigation"
            className={containerClasses}
            aria-label="Main navigation"
            role="navigation"
        >
            <div className={logoContainerClasses}>
                {!isCollapsed && (
                    <div className="flex items-center gap-2.5" aria-label="NodeFlow logo">
                        <div className="w-7 h-7 flex-shrink-0 bg-primary rounded-lg flex items-center justify-center text-primary-foreground font-bold text-sm" aria-hidden="true">
                            N
                        </div>
                        <span className="sidebar-logo-text font-semibold text-base tracking-tight">NodeFlow</span>
                    </div>
                )}
                {isCollapsed && (
                    <div className="w-7 h-7 flex-shrink-0 bg-primary rounded-lg flex items-center justify-center text-primary-foreground font-bold text-sm" aria-label="NodeFlow logo" role="img">
                        N
                    </div>
                )}
                {!isCollapsed && <SidebarToggle isCollapsed={isCollapsed} onClick={toggleSidebar} toggleRef={toggleButtonRef} />}
            </div>

            {isCollapsed && (
                <div className="px-4 -mt-4 flex justify-center">
                    <SidebarToggle isCollapsed={isCollapsed} onClick={toggleSidebar} toggleRef={toggleButtonRef} />
                </div>
            )}

            <div className="flex flex-col gap-2" role="menu" aria-label="Main menu">
                <SidebarItem
                    icon={Home}
                    label="Overview"
                    active={isOverviewActive}
                    to="/dashboard"
                    isCollapsed={isCollapsed}

                />
                <SidebarItem
                    icon={FileText}
                    label="Workflows"
                    active={isWorkflowsActive}
                    to="/workflows/new/designer"
                    isCollapsed={isCollapsed}

                />
                <SidebarItem
                    icon={Grid}
                    label="Templates"
                    active={isTemplatesActive}
                    to="/templates"
                    isCollapsed={isCollapsed}

                />
                <SidebarItem
                    icon={Key}
                    label="Credentials"
                    active={isCredentialsActive}
                    to="/credentials"
                    isCollapsed={isCollapsed}

                />
                <SidebarItem
                    icon={Clock}
                    label="Scheduler"
                    active={isSchedulerActive}
                    to="/scheduler"
                    isCollapsed={isCollapsed}

                />
            </div>

            {onCompassClick && (
                <div className="flex flex-col gap-2" role="menu" aria-label="Analysis tools">
                    <div className="sidebar-section-divider" role="separator" aria-hidden="true"></div>
                    <div className={sectionLabelClasses} aria-hidden={isCollapsed}>
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Analysis</span>
                    </div>
                    <SidebarItem
                        icon={Compass}
                        label="Compass"
                        active={false}
                        onClick={onCompassClick}
                        badge={compassIssueCount}
                        badgeColor={compassIssueCount > 0 ? 'bg-amber-500' : 'bg-green-500'}
                        isCollapsed={isCollapsed}

                    />
                </div>
            )}

            {/* Admin Section - Only visible to admins/owners */}
            {(user?.role === 'admin' || user?.role === 'owner') && (
                <div className="flex flex-col gap-2 mt-4" role="menu" aria-label="Admin tools">
                    <div className="sidebar-section-divider" role="separator" aria-hidden="true"></div>
                    <div className={sectionLabelClasses} aria-hidden={isCollapsed}>
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Admin</span>
                    </div>
                    <SidebarItem
                        icon={Shield}
                        label="Admin Panel"
                        active={location.pathname.startsWith('/admin')}
                        to="/admin"
                        isCollapsed={isCollapsed}

                    />
                </div>
            )}

            <div className="mt-auto flex flex-col gap-2" role="menu" aria-label="Settings and account">
                <SidebarItem
                    icon={SettingsIcon}
                    label="Settings"
                    active={isSettingsActive}
                    to="/settings"
                    isCollapsed={isCollapsed}

                />
                <SidebarItem
                    icon={LogOut}
                    label="Logout"
                    onClick={logout}
                    isCollapsed={isCollapsed}
                />
            </div>

            <SidebarTooltip text={user?.email || 'User Profile'} show={isCollapsed}>
                <div
                    className={userProfileClasses}
                    role="region"
                    aria-label="User profile"
                >
                    {settings?.account?.avatarUrl ? (
                        <div
                            className="rounded-full overflow-hidden border border-border/50 flex-shrink-0 flex items-center justify-center"
                            style={{ width: '32px', height: '32px', flex: '0 0 32px' }}
                        >
                            <img
                                src={settings.account.avatarUrl}
                                alt={userAvatarLabel}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                        </div>
                    ) : (
                        <div
                            className="w-8 h-8 rounded-full bg-pastel-purple flex items-center justify-center text-pastel-purple-foreground font-semibold text-xs flex-shrink-0"
                            aria-label={userAvatarLabel}
                            role="img"
                        >
                            {user?.email?.charAt(0).toUpperCase() || 'U'}
                        </div>
                    )}
                    {!isCollapsed && (
                        <div className="sidebar-user-info flex flex-col overflow-hidden">
                            <span className="text-xs font-semibold truncate">{settings?.account?.displayName || user?.email?.split('@')[0] || 'User'}</span>
                            <span className="text-[10px] text-muted-foreground truncate">{user?.email || 'Not logged in'}</span>
                        </div>
                    )}
                </div>
            </SidebarTooltip>
        </nav>
    );
}

export default Sidebar;
