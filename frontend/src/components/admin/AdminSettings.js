import React, { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import { Server, Database, ShieldCheck, Mail } from 'lucide-react';

import { api } from '../../utils/api';

const AdminSettings = () => {
    const [settings, setSettings] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Fetch settings
        api.admin.settings.get()
            .then(data => {
                setSettings(data);
                setLoading(false);
            })
            .catch(err => setLoading(false));
    }, []);

    const InfoRow = ({ label, value, icon: Icon }) => (
        <div className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
            <div className="flex items-center gap-3">
                {Icon && <Icon size={16} className="text-muted-foreground" />}
                <span className="text-sm text-foreground font-medium">{label}</span>
            </div>
            <span className="text-sm text-muted-foreground font-mono bg-secondary/50 px-2 py-0.5 rounded">
                {value || 'Unknown'}
            </span>
        </div>
    );

    return (
        <AdminLayout>
            <div className="mb-8">
                <h1 className="text-2xl font-semibold text-foreground">System Settings</h1>
                <p className="text-sm text-muted-foreground mt-1">View and manage system configurations</p>
            </div>

            {loading ? (
                <div className="text-muted-foreground">Loading...</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="p-6">
                        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                            <Server size={20} className="text-primary" />
                            Environment
                        </h2>
                        <div className="flex flex-col">
                            <InfoRow label="Environment" value={settings?.env} />
                            <InfoRow label="Node Version" value={settings?.nodeVersion} />
                            <InfoRow label="Software Version" value={settings?.version} />
                        </div>
                    </Card>

                    <Card className="p-6">
                        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                            <ShieldCheck size={20} className="text-primary" />
                            Status & Features
                        </h2>
                        <div className="flex flex-col space-y-4">
                            <div className="flex items-center justify-between py-2">
                                <div className="flex items-center gap-3">
                                    <Mail size={16} className="text-muted-foreground" />
                                    <span className="text-sm text-foreground font-medium">SMTP Email</span>
                                </div>
                                <Badge variant={settings?.smtpEnabled ? 'success' : 'destructive'}>
                                    {settings?.smtpEnabled ? 'Enabled' : 'Disabled'}
                                </Badge>
                            </div>

                            <div className="flex items-center justify-between py-2">
                                <div className="flex items-center gap-3">
                                    <Database size={16} className="text-muted-foreground" />
                                    <span className="text-sm text-foreground font-medium">Database Host</span>
                                </div>
                                <span className="text-sm text-muted-foreground">{settings?.dbHost}</span>
                            </div>
                        </div>
                    </Card>
                </div>
            )}
        </AdminLayout>
    );
};

export default AdminSettings;
