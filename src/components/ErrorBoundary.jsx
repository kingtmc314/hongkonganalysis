import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMsg: error?.message || String(error || 'Unknown render error'),
    };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMsg: '' });
    }
  }

  componentDidCatch(error) {
    if (typeof console !== 'undefined') {
      console.error('[ErrorBoundary]', error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="detail-drawer"
          style={{
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            background: '#ffffff',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 14, color: '#b91c1c' }}>
            ⚠️ 資訊卡載入異常（已自動攔截錯誤）
          </div>
          <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
            {this.state.errorMsg}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                this.setState({ hasError: false, errorMsg: '' });
                this.props.onClose?.();
              }}
            >
              關閉視窗
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => this.setState({ hasError: false, errorMsg: '' })}
            >
              重試
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
