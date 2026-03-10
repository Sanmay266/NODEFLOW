import React, { useState, useEffect, useContext } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import AuthContext from '../../contexts/AuthContext';
import {
    Users,
    Settings,
    Activity,
    ArrowLeft,
    Shield,
    LayoutDashboard,
    ScrollText,
    Bell,
    Key
} from 'lucide-react';

const AdminLayout = ({ children }) => {
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();
    const location = useLocation();
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) {
            // User not yet loaded from context - keep showing loading
            return;
        }
        if (user.role !== 'admin' && user.role !== 'owner') {
            navigate('/dashboard');
        } else {
            setLoading(false);
        }
    }, [user, navigate]);

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-background text-foreground">
                Loading Admin Panel...
            </div>
        );
    }

    const adminLinks = [
        { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
        { path: '/admin/users', label: 'User Management', icon: Users },
        { path: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
        { path: '/admin/settings', label: 'System Settings', icon: Settings },
    ];

    return (
        <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
            {/* Admin Sidebar - Matches main Sidebar styles */}
            <div className="w-64 flex-shrink-0 flex flex-col gap-6 p-4 h-full border-r border-border/50 bg-background md:flex hidden">
                <div className="px-4 py-2 flex items-center gap-3">
                    <div className="w-8 h-8 flex-shrink-0 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-lg">
                        <Shield size={18} />
                    </div>
                    <span className="font-bold text-xl tracking-tight">Admin</span>
                </div>

                <nav className="flex-1 flex flex-col gap-2">
                    {adminLinks.map((link) => {
                        const Icon = link.icon;
                        const isActive = location.pathname === link.path;
                        return (
                            <Link
                                key={link.path}
                                to={link.path}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${isActive
                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                                    }`}
                            >
                                <Icon size={20} />
                                <span className="font-medium text-sm">{link.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="mt-auto">
                    <Link
                        to="/dashboard"
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-all"
                    >
                        <ArrowLeft size={20} />
                        <span className="font-medium text-sm">Back to App</span>
                    </Link>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto">
                <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden relative">
                    <div className="p-8 overflow-y-auto h-full">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminLayout;
