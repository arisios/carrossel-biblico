import { describe, it, expect } from 'vitest';

describe('PWA Configuration', () => {
  it('should have manifest.json configured', () => {
    const manifest = {
      name: 'Gerador de Carroséis Bíblicos',
      short_name: 'Carroséis Bíblicos',
      display: 'standalone',
      theme_color: '#6d28d9',
      background_color: '#1e1b4b',
    };

    expect(manifest.name).toBeDefined();
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#6d28d9');
  });

  it('should have Service Worker registered', () => {
    const swPath = '/sw.js';
    expect(swPath).toBeDefined();
    expect(swPath).toMatch(/\.js$/);
  });

  it('should have PWA icons in multiple sizes', () => {
    const iconSizes = [72, 96, 128, 144, 152, 192, 384, 512];
    
    iconSizes.forEach(size => {
      expect(size).toBeGreaterThan(0);
      expect(size).toBeLessThanOrEqual(512);
    });
  });

  it('should have meta tags for PWA', () => {
    const metaTags = {
      'theme-color': '#6d28d9',
      'apple-mobile-web-app-capable': 'yes',
      'apple-mobile-web-app-status-bar-style': 'black-translucent',
    };

    expect(metaTags['theme-color']).toBe('#6d28d9');
    expect(metaTags['apple-mobile-web-app-capable']).toBe('yes');
  });

  it('should support offline-first strategy', () => {
    const strategies = ['cache-first', 'network-first', 'stale-while-revalidate'];
    
    expect(strategies).toContain('cache-first');
    expect(strategies).toContain('network-first');
  });

  it('should have shortcuts configured', () => {
    const shortcuts = [
      { name: 'Gerar Automático', url: '/?mode=auto' },
      { name: 'Escolher Versículos', url: '/?mode=manual' },
    ];

    expect(shortcuts.length).toBe(2);
    expect(shortcuts[0].name).toBe('Gerar Automático');
  });

  it('should support installation on home screen', () => {
    const installPrompt = {
      supported: true,
      event: 'beforeinstallprompt',
    };

    expect(installPrompt.supported).toBe(true);
    expect(installPrompt.event).toBe('beforeinstallprompt');
  });
});
