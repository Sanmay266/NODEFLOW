import React from 'react';

const Card = ({ children, className = '', ...props }) => {
    return (
        <div
            className={`bg-card text-card-foreground rounded-3xl shadow-sm border border-border/50 ${className}`}
            {...props}
        >
            {children}
        </div>
    );
};

export default Card;
