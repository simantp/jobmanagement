import React from 'react';
import SettingsIndex from '@/Pages/Admin/Settings/Index';
import { WorkflowStage } from '@/types';

interface WorkflowStagesIndexProps {
    stages: WorkflowStage[];
}

export default function WorkflowStagesIndex(props: WorkflowStagesIndexProps) {
    return <SettingsIndex {...props} defaultTab="workflow" />;
}
