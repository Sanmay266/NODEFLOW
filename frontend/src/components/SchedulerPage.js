/**
 * SchedulerPage - Full page wrapper for workflow scheduling
 * Provides a dedicated page for managing scheduled workflow executions
 */

import { useState } from 'react';
import Sidebar from './layout/Sidebar';
import SchedulerPanel from './SchedulerPanel';

const SchedulerPage = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleSidebarToggle = (isCollapsed) => {
    setSidebarCollapsed(isCollapsed);
  };

  return (
    <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
      <Sidebar onSidebarToggle={handleSidebarToggle} />
      
      <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${
        sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'
      }`}>
        <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden">
          <SchedulerPanel />
        </div>
      </div>
    </div>
  );
};

export default SchedulerPage;
