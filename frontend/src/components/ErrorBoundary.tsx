import { Component, type ErrorInfo, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { AlertTriangle, RefreshCw, Home } from "lucide-react"

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("SynaptiFi Runtime Error Boundary Caught:", error, errorInfo)
    this.setState({ errorInfo })
  }

  public handleReload = () => {
    window.location.reload()
  }

  public handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
    window.location.href = "/"
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6 text-foreground">
          <div className="max-w-md w-full bg-card border border-border shadow-2xl rounded-2xl p-6 sm:p-8 space-y-6 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center ring-8 ring-destructive/5">
              <AlertTriangle className="h-7 w-7" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Something went wrong
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                SynaptiFi encountered an unexpected rendering error. The application state has been preserved to prevent data loss.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 bg-muted/60 border border-border/80 rounded-xl text-left overflow-x-auto max-h-32">
                <p className="font-mono text-[11px] text-destructive break-all">
                  {this.state.error.message || String(this.state.error)}
                </p>
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={this.handleGoHome}
                className="gap-1.5 text-xs h-9"
              >
                <Home className="h-3.5 w-3.5" />
                Return to Dashboard
              </Button>
              <Button
                size="sm"
                onClick={this.handleReload}
                className="gap-1.5 text-xs h-9 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reload Application
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
