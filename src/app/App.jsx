import React from 'react';
import AppRoutes from './routes';
import { ConfigProvider, App as AntdApp } from 'antd';
import { antdTheme } from './styles';

function App() {
  return (
    <ConfigProvider theme={antdTheme}>
      <AntdApp
        message={{ maxCount: 2, duration: 3.5 }}
        notification={{ placement: 'bottom', bottom: 32, maxCount: 2 }}
      >
        <div>
          <AppRoutes />
        </div>
      </AntdApp>
    </ConfigProvider>
  );
}

export default App;
