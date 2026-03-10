import React from 'react';

const variants = {
    default: 'bg-secondary text-secondary-foreground',
    secondary: 'bg-secondary text-secondary-foreground',
    success: 'bg-green-100 text-green-700',
    destructive: 'bg-red-100 text-red-700',
    warning: 'bg-yellow-100 text-yellow-700',
    purple: 'bg-pastel-purple text-pastel-purple-foreground',
    peach: 'bg-pastel-peach text-pastel-peach-foreground',
    mint: 'bg-pastel-mint text-pastel-mint-foreground',
    blue: 'bg-pastel-blue text-pastel-blue-foreground',
    outline: 'border border-border text-foreground bg-transparent'
};

const Badge = ({ children, variant = 'default', className = '', ...props }) => {
    const variantStyles = variants[variant] || variants.default;

    return (
        <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${variantStyles} ${className}`}
            {...props}
        >
            {children}
        </span>
    );
};

export default Badge;
