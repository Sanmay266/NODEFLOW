import React, { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import { Trash2, UserPlus, Search, Shield, User as UserIcon } from 'lucide-react';

import { api } from '../../utils/api';
import { useNotifications } from '../NotificationProvider';

const UserManagement = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const notifications = useNotifications();

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const data = await api.admin.users.list();
            if (data.users) {
                setUsers(data.users);
            } else {
                setUsers([]);
            }
            setError(null);
        } catch (err) {
            console.error(err);
            setError("Could not load users. Ensure backend is running.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const handleRoleChange = async (userId, newRole) => {
        try {
            // Optimistic update
            const previousUsers = [...users];
            setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u));

            try {
                await api.admin.users.updateRole(userId, newRole);
                notifications.success('User role updated successfully');
            } catch (err) {
                setUsers(previousUsers); // Revert
                notifications.error('Failed to update user role');
                throw err;
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleDeleteUser = async (userId) => {
        if (window.confirm('Are you sure you want to delete this user?')) {
            try {
                await api.admin.users.delete(userId);
                setUsers(users.filter(u => u.id !== userId));
                notifications.success('User deleted successfully');
            } catch (err) {
                console.error(err);
                notifications.error('Failed to delete user');
            }
        }
    };

    const filteredUsers = users.filter(user =>
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <AdminLayout>
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-semibold text-foreground">User Management</h1>
                    <p className="text-sm text-muted-foreground mt-1">Manage user access and roles</p>
                </div>
                <button className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all">
                    <UserPlus size={16} />
                    Invite User
                </button>
            </div>

            <div className="mb-6 max-w-md">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                    <input
                        type="text"
                        placeholder="Search users..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
                    />
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12 text-muted-foreground">Loading users...</div>
            ) : error ? (
                <div className="p-4 bg-red-50 text-red-600 rounded-lg">{error}</div>
            ) : (
                <Card className="overflow-hidden bg-white shadow-none border border-border/50">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-secondary/50 border-b border-border/50">
                                <tr>
                                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">User</th>
                                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Role</th>
                                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Workflows</th>
                                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Executions</th>
                                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Joined</th>
                                    <th className="p-4 text-xs font-semibold text-muted-foreground text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {filteredUsers.map((user) => (
                                    <tr key={user.id} className="hover:bg-secondary/20 transition-colors">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-muted-foreground">
                                                    <UserIcon size={14} />
                                                </div>
                                                <span className="font-medium text-sm text-foreground">{user.email}</span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <select
                                                value={user.role}
                                                onChange={(e) => handleRoleChange(user.id, e.target.value)}
                                                className="bg-transparent text-sm border-none focus:ring-0 cursor-pointer font-medium text-primary hover:text-primary/80"
                                            >
                                                <option value="member">Member</option>
                                                <option value="admin">Admin</option>
                                                <option value="owner">Owner</option>
                                            </select>
                                        </td>
                                        <td className="p-4 text-sm font-medium text-foreground">
                                            {user.workflowsCount || 0}
                                        </td>
                                        <td className="p-4 text-sm font-medium text-foreground">
                                            {user.executionsCount || 0}
                                        </td>
                                        <td className="p-4 text-sm text-muted-foreground">
                                            {new Date(user.created_at).toLocaleDateString()}
                                        </td>
                                        <td className="p-4 text-right">
                                            <button
                                                onClick={() => handleDeleteUser(user.id)}
                                                className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                title="Delete User"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {filteredUsers.length === 0 && (
                        <div className="p-12 text-center text-muted-foreground">
                            No users found matching your search.
                        </div>
                    )}
                </Card>
            )}
        </AdminLayout>
    );
};

export default UserManagement;
