import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';

const TopBar = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 bg-card/80 backdrop-blur-md border-b border-border">
      <div className="max-w-3xl mx-auto flex items-center justify-between px-4 h-12">
        <span className="font-extrabold text-sm tracking-tight text-foreground">
          Tindahan
        </span>
        <button
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          className="flex items-center justify-center w-9 h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors active:scale-90"
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5" />
          ) : (
            <Moon className="w-5 h-5" />
          )}
        </button>
      </div>
    </header>
  );
};

export default TopBar;
