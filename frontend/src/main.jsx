import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("React ErrorBoundary catch:", error, errorInfo);
  }

  reinitialiser = () => {
    localStorage.clear();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-center p-6 text-center">
          <div className="bg-white rounded-2xl p-8 shadow-xl max-w-md w-full border border-stone-200 space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
              ⚠️
            </div>
            <h2 className="text-xl font-bold text-stone-800">Une erreur d'affichage est survenue</h2>
            <p className="text-xs text-stone-500 leading-relaxed">
              Un problème d'état local ou de session empêche l'affichage correct. Cliquez sur le bouton ci-dessous pour réinitialiser la session et réafficher la plateforme.
            </p>
            {this.state.error && (
              <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 text-[11px] font-mono text-rose-700 text-left overflow-x-auto max-h-32">
                {this.state.error.toString()}
              </div>
            )}
            <button
              type="button"
              onClick={this.reinitialiser}
              className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-2.5 rounded-xl text-xs transition cursor-pointer shadow-sm"
            >
              Réinitialiser la session & Réessayer
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
