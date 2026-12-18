import React, { useState } from 'react';
import { API_BASE_URL } from '../api';
import '../css/LoginPage.css';

function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('Admin');
  const [password, setPassword] = useState('myadmin');
  const [usernameError, setUsernameError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const missingUsername = !username.trim();
    const missingPassword = !password.trim();
    setUsernameError(missingUsername ? 'Username is required.' : '');
    setPasswordError(missingPassword ? 'Password is required.' : '');

    if (missingUsername || missingPassword) {
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(API_BASE_URL + '/AzkoAPI/GetUserData', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          Username: username,
          Password: password,
          TypeID: 1,
        }),
      });

      if (!response.ok) {
        setPasswordError('Invalid login ID or password.');
        return;
      }

      const user = await response.json();
      if (
        !user
        || !Number.isFinite(user.userID)
        || typeof user.employeeName !== 'string'
        || !user.employeeName.trim()
        || !Number.isFinite(user.roleID)
        || typeof user.connString !== 'string'
        || !user.connString.trim()
        || typeof user.token !== 'string'
        || !user.token.trim()
      ) {
        setPasswordError('Invalid login ID or password.');
        return;
      }

      onLogin(user);
    } catch {
      setPasswordError('Invalid login ID or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <header className="login-header">
        <div className="login-header-content">Welcome To AzkoPOS</div>
      </header>

      <div className="main-panel login-main-panel">
        <div className="content-wrapper login-content-wrapper">
          <div className="page-header flex-wrap">
            <h3 className="mb-0">Login Form</h3>
          </div>
          <div className="row">
            <div className="card" style={{ width: '100%' }}>
              <div className="card-body">
                <form noValidate onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="txtUsername">Username *</label>
                    <input
                      id="txtUsername"
                      className="form-control"
                      type="text"
                      placeholder="Username"
                      aria-invalid={Boolean(usernameError)}
                      aria-describedby={usernameError ? 'username-error' : undefined}
                      value={username}
                      onChange={(event) => {
                        setUsername(event.target.value);
                        setUsernameError('');
                      }}
                      required
                    />
                    {usernameError && (
                      <span id="username-error" className="required-field-error" role="alert">
                        {usernameError}
                      </span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="txtPassword">Password *</label>
                    <div className="login-password-field">
                      <input
                        id="txtPassword"
                        className="form-control"
                        type={isPasswordVisible ? 'text' : 'password'}
                        placeholder="Password"
                        aria-invalid={Boolean(passwordError)}
                        aria-describedby={passwordError ? 'password-error' : undefined}
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value);
                          setPasswordError('');
                        }}
                        required
                      />
                      <button
                        type="button"
                        className="login-password-toggle"
                        aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                        aria-pressed={isPasswordVisible}
                        onClick={() => setIsPasswordVisible((visible) => !visible)}
                      >
                        {isPasswordVisible ? (
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
                            <path d="M9.9 5.2A10.7 10.7 0 0112 5c5.5 0 9 7 9 7a15.8 15.8 0 01-3 3.8M6.2 6.2C3.9 7.7 3 12 3 12s3.5 7 9 7a9.8 9.8 0 004.1-.9" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7z" />
                            <circle cx="12" cy="12" r="2.5" />
                          </svg>
                        )}
                      </button>
                    </div>
                    {passwordError && (
                      <span id="password-error" className="required-field-error" role="alert">
                        {passwordError}
                      </span>
                    )}
                  </div>

                  <button type="submit" className="btn btn-primary mr-2" disabled={isSubmitting}>
                    {isSubmitting ? 'Logging in...' : 'Login'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      setUsername('');
                      setPassword('');
                      setUsernameError('');
                      setPasswordError('');
                    }}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>

        <footer className="footer">
          <div className="d-sm-flex justify-content-center justify-content-sm-between">
            <span className="text-muted d-block text-center text-sm-left d-sm-inline-block">
              Copyright © AzkoIT 2025
            </span>
            <span className="float-none float-sm-right d-block mt-1 mt-sm-0 text-center">
              &nbsp;
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default LoginPage;
