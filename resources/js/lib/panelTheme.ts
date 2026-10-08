import { useState, useEffect } from 'react';

export type PanelThemeId = 'slate' | 'hs_signature' | 'obsidian' | 'emerald' | 'velvet';

export interface PanelThemeConfig {
    id: PanelThemeId;
    name: string;
    description: string;
    // Header Colors
    headerBg: string;
    headerBorder: string;
    headerText: string;
    headerSubtext: string;
    // Primary Actions
    accentColor: string;
    accentText: string;
    accentHover: string;
    // Elevated Cards & Surfaces
    cardBg: string;
    cardBorder: string;
    cardHoverBg: string;
    // Badges & Status Indicators
    badgeBg: string;
    badgeText: string;
    unreadAccent: string;
    // Chat Message Bubbles
    bubbleMeBg: string;
    bubbleMeText: string;
    bubbleOtherBg: string;
    bubbleOtherText: string;
    // Preview Palette Swatches
    previewSwatches: [string, string, string, string];
}

export const PANEL_THEMES: Record<PanelThemeId, PanelThemeConfig> = {
    slate: {
        id: 'slate',
        name: 'Modern Slate & Electric Blue',
        description: 'Ultra-crisp dark slate surfaces, electric blue actions, refined modern contrast',
        headerBg: '#0F172A',
        headerBorder: '#1E293B',
        headerText: '#F8FAFC',
        headerSubtext: '#94A3B8',
        accentColor: '#2563EB',
        accentText: '#FFFFFF',
        accentHover: '#1D4ED8',
        cardBg: '#1E293B',
        cardBorder: '#334155',
        cardHoverBg: '#273549',
        badgeBg: '#1E293B',
        badgeText: '#93C5FD',
        unreadAccent: '#3B82F6',
        bubbleMeBg: '#2563EB',
        bubbleMeText: '#FFFFFF',
        bubbleOtherBg: '#1E293B',
        bubbleOtherText: '#F8FAFC',
        previewSwatches: ['#0F172A', '#1E293B', '#2563EB', '#F8FAFC'],
    },
    hs_signature: {
        id: 'hs_signature',
        name: 'HS Creations Signature Navy',
        description: 'Official HS Creations brand: Obsidian midnight, slate navy, royal steel blue & warm cream',
        headerBg: '#010736',
        headerBorder: '#0D1C42',
        headerText: '#FCF1D0',
        headerSubtext: 'rgba(252, 241, 208, 0.75)',
        accentColor: '#22396F',
        accentText: '#FCF1D0',
        accentHover: '#2A4687',
        cardBg: '#0D1C42',
        cardBorder: '#1F3463',
        cardHoverBg: '#142754',
        badgeBg: '#22396F',
        badgeText: '#FCF1D0',
        unreadAccent: '#22396F',
        bubbleMeBg: '#22396F',
        bubbleMeText: '#FCF1D0',
        bubbleOtherBg: '#0D1C42',
        bubbleOtherText: '#FCF1D0',
        previewSwatches: ['#010736', '#0D1C42', '#22396F', '#FCF1D0'],
    },
    obsidian: {
        id: 'obsidian',
        name: 'Obsidian & Amber Gold',
        description: 'Deep carbon surfaces, rich charcoal slate, vibrant amber action buttons',
        headerBg: '#0B0F19',
        headerBorder: '#1F2937',
        headerText: '#FEF3C7',
        headerSubtext: '#9CA3AF',
        accentColor: '#D97706',
        accentText: '#FFFFFF',
        accentHover: '#B45309',
        cardBg: '#1F2937',
        cardBorder: '#374151',
        cardHoverBg: '#263346',
        badgeBg: '#1F2937',
        badgeText: '#FCD34D',
        unreadAccent: '#F59E0B',
        bubbleMeBg: '#D97706',
        bubbleMeText: '#FFFFFF',
        bubbleOtherBg: '#1F2937',
        bubbleOtherText: '#F9FAFB',
        previewSwatches: ['#0B0F19', '#1F2937', '#D97706', '#FEF3C7'],
    },
    emerald: {
        id: 'emerald',
        name: 'Emerald Operations & Forest',
        description: 'Deep pine base, forest slate elevation, vivid emerald accents & mint highlights',
        headerBg: '#022C22',
        headerBorder: '#064E3B',
        headerText: '#ECFDF5',
        headerSubtext: '#6EE7B7',
        accentColor: '#059669',
        accentText: '#FFFFFF',
        accentHover: '#047857',
        cardBg: '#064E3B',
        cardBorder: '#059669',
        cardHoverBg: '#085C46',
        badgeBg: '#064E3B',
        badgeText: '#A7F3D0',
        unreadAccent: '#10B981',
        bubbleMeBg: '#059669',
        bubbleMeText: '#FFFFFF',
        bubbleOtherBg: '#064E3B',
        bubbleOtherText: '#ECFDF5',
        previewSwatches: ['#022C22', '#064E3B', '#059669', '#ECFDF5'],
    },
    velvet: {
        id: 'velvet',
        name: 'Imperial Velvet & Crimson',
        description: 'Deep maroon base, velvet burgundy elevation, rich crimson action buttons',
        headerBg: '#1A0505',
        headerBorder: '#380D0D',
        headerText: '#FFF1F2',
        headerSubtext: '#FDA4AF',
        accentColor: '#9F1239',
        accentText: '#FFFFFF',
        accentHover: '#881337',
        cardBg: '#380D0D',
        cardBorder: '#4C1D1D',
        cardHoverBg: '#451212',
        badgeBg: '#380D0D',
        badgeText: '#FECDD3',
        unreadAccent: '#E11D48',
        bubbleMeBg: '#9F1239',
        bubbleMeText: '#FFFFFF',
        bubbleOtherBg: '#380D0D',
        bubbleOtherText: '#FFF1F2',
        previewSwatches: ['#1A0505', '#380D0D', '#9F1239', '#FFF1F2'],
    },
};

const STORAGE_KEY = 'hs_alert_chat_theme';
const EVENT_NAME = 'hs-panel-theme-change';

export function getSavedPanelThemeId(): PanelThemeId {
    if (typeof window === 'undefined') return 'slate';
    const saved = localStorage.getItem(STORAGE_KEY) as PanelThemeId;
    if (saved && PANEL_THEMES[saved]) {
        return saved;
    }
    return 'slate';
}

export function savePanelThemeId(themeId: PanelThemeId): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, themeId);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: themeId }));
}

export function usePanelTheme() {
    const [currentThemeId, setCurrentThemeId] = useState<PanelThemeId>(() => getSavedPanelThemeId());

    useEffect(() => {
        const handleThemeChange = (e: Event) => {
            const customEvent = e as CustomEvent<PanelThemeId>;
            if (customEvent.detail && PANEL_THEMES[customEvent.detail]) {
                setCurrentThemeId(customEvent.detail);
            }
        };

        window.addEventListener(EVENT_NAME, handleThemeChange);
        return () => window.removeEventListener(EVENT_NAME, handleThemeChange);
    }, []);

    const setTheme = (themeId: PanelThemeId) => {
        savePanelThemeId(themeId);
        setCurrentThemeId(themeId);
    };

    const config = PANEL_THEMES[currentThemeId] || PANEL_THEMES.slate;

    return {
        themeId: currentThemeId,
        themeConfig: config,
        allThemes: Object.values(PANEL_THEMES),
        setTheme,
    };
}
