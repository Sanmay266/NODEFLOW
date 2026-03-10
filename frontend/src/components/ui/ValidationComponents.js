/**
 * Validation UI Components
 * Reusable components for displaying validation errors and field states
 */

import React from 'react';
import { AlertCircle, CheckCircle, Info, AlertTriangle, X } from 'lucide-react';

/**
 * Field error message component
 */
export const FieldError = ({ error, className = '' }) => {
  if (!error) return null;

  return (
    <div className={`flex items-center gap-1.5 mt-1.5 text-red-500 text-xs ${className}`}>
      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
      <span>{error}</span>
    </div>
  );
};

/**
 * Field success indicator
 */
export const FieldSuccess = ({ message, className = '' }) => {
  return (
    <div className={`flex items-center gap-1.5 mt-1.5 text-green-500 text-xs ${className}`}>
      <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
      <span>{message || 'Valid'}</span>
    </div>
  );
};

/**
 * Field hint/info message
 */
export const FieldHint = ({ hint, className = '' }) => {
  if (!hint) return null;

  return (
    <div className={`flex items-center gap-1.5 mt-1.5 text-gray-400 text-xs ${className}`}>
      <Info className="w-3.5 h-3.5 flex-shrink-0" />
      <span>{hint}</span>
    </div>
  );
};

/**
 * Required field indicator
 */
export const RequiredIndicator = ({ className = '' }) => (
  <span className={`text-red-500 ml-0.5 ${className}`}>*</span>
);

/**
 * Form field wrapper with label and error handling
 */
export const FormField = ({
  label,
  error,
  hint,
  required,
  touched,
  valid,
  children,
  className = ''
}) => {
  const showError = touched && error;
  const showSuccess = touched && valid && !error;

  return (
    <div className={`mb-4 ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-slate-600 mb-2">
          {label}
          {required && <RequiredIndicator />}
        </label>
      )}
      
      <div className={`
        relative
        ${showError ? 'has-error' : ''}
        ${showSuccess ? 'has-success' : ''}
      `}>
        {children}
      </div>

      {showError && <FieldError error={error} />}
      {showSuccess && <FieldSuccess />}
      {!showError && !showSuccess && hint && <FieldHint hint={hint} />}
    </div>
  );
};

/**
 * Validation summary banner
 */
export const ValidationSummary = ({ errors, onDismiss, className = '' }) => {
  if (!errors || Object.keys(errors).length === 0) return null;

  const errorList = Object.entries(errors);

  return (
    <div className={`
      bg-red-50 border border-red-200 rounded-xl p-4 mb-4
      ${className}
    `}>
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
          <AlertCircle className="w-4 h-4 text-red-500" />
        </div>
        <div className="flex-1">
          <h4 className="text-sm font-semibold text-red-800 mb-1">
            Please fix the following errors:
          </h4>
          <ul className="text-sm text-red-600 space-y-1">
            {errorList.map(([field, message]) => (
              <li key={field} className="flex items-center gap-1">
                <span className="w-1 h-1 bg-red-400 rounded-full" />
                <span className="font-medium">{field}:</span> {message}
              </li>
            ))}
          </ul>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1 hover:bg-red-100 rounded transition-colors"
          >
            <X className="w-4 h-4 text-red-400" />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Warning banner for non-blocking issues
 */
export const WarningBanner = ({ message, details, onDismiss, className = '' }) => {
  return (
    <div className={`
      bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4
      ${className}
    `}>
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
        </div>
        <div className="flex-1">
          <h4 className="text-sm font-semibold text-amber-800">{message}</h4>
          {details && (
            <p className="text-sm text-amber-600 mt-1">{details}</p>
          )}
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1 hover:bg-amber-100 rounded transition-colors"
          >
            <X className="w-4 h-4 text-amber-400" />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Success banner
 */
export const SuccessBanner = ({ message, details, onDismiss, className = '' }) => {
  return (
    <div className={`
      bg-green-50 border border-green-200 rounded-xl p-4 mb-4
      ${className}
    `}>
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
          <CheckCircle className="w-4 h-4 text-green-500" />
        </div>
        <div className="flex-1">
          <h4 className="text-sm font-semibold text-green-800">{message}</h4>
          {details && (
            <p className="text-sm text-green-600 mt-1">{details}</p>
          )}
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1 hover:bg-green-100 rounded transition-colors"
          >
            <X className="w-4 h-4 text-green-400" />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Inline validation status indicator
 */
export const ValidationStatus = ({ isValid, isValidating, errorCount = 0 }) => {
  if (isValidating) {
    return (
      <div className="flex items-center gap-1.5 text-gray-400 text-xs">
        <div className="w-3 h-3 border-2 border-gray-300 border-t-gray-500 rounded-full animate-spin" />
        <span>Validating...</span>
      </div>
    );
  }

  if (isValid) {
    return (
      <div className="flex items-center gap-1.5 text-green-500 text-xs">
        <CheckCircle className="w-3.5 h-3.5" />
        <span>All fields valid</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-red-500 text-xs">
      <AlertCircle className="w-3.5 h-3.5" />
      <span>{errorCount} error{errorCount !== 1 ? 's' : ''}</span>
    </div>
  );
};

/**
 * Input wrapper with validation styling
 */
export const ValidatedInput = ({
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  touched,
  required,
  placeholder,
  disabled,
  className = '',
  ...props
}) => {
  const hasError = touched && error;
  const isValid = touched && !error && value;

  return (
    <input
      type={type}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      disabled={disabled}
      placeholder={placeholder}
      className={`
        w-full px-3 py-2.5 rounded-lg text-sm outline-none transition-all
        ${hasError 
          ? 'bg-red-50 border-2 border-red-300 focus:border-red-500 focus:ring-2 focus:ring-red-500/20' 
          : isValid
            ? 'bg-green-50 border border-green-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/20'
            : 'bg-slate-50 border border-slate-200 hover:border-indigo-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
        }
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        ${className}
      `}
      {...props}
    />
  );
};

/**
 * Textarea wrapper with validation styling
 */
export const ValidatedTextarea = ({
  value,
  onChange,
  onBlur,
  error,
  touched,
  required,
  placeholder,
  disabled,
  rows = 3,
  className = '',
  ...props
}) => {
  const hasError = touched && error;
  const isValid = touched && !error && value;

  return (
    <textarea
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      disabled={disabled}
      placeholder={placeholder}
      rows={rows}
      className={`
        w-full px-3 py-2.5 rounded-lg text-sm outline-none transition-all resize-none
        ${hasError 
          ? 'bg-red-50 border-2 border-red-300 focus:border-red-500 focus:ring-2 focus:ring-red-500/20' 
          : isValid
            ? 'bg-green-50 border border-green-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/20'
            : 'bg-slate-50 border border-slate-200 hover:border-indigo-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
        }
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        ${className}
      `}
      {...props}
    />
  );
};

/**
 * Select wrapper with validation styling
 */
export const ValidatedSelect = ({
  value,
  onChange,
  onBlur,
  error,
  touched,
  required,
  options = [],
  placeholder,
  disabled,
  className = '',
  ...props
}) => {
  const hasError = touched && error;
  const isValid = touched && !error && value;

  return (
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      disabled={disabled}
      className={`
        w-full px-3 py-2.5 rounded-lg text-sm outline-none transition-all appearance-none cursor-pointer
        ${hasError 
          ? 'bg-red-50 border-2 border-red-300 focus:border-red-500 focus:ring-2 focus:ring-red-500/20' 
          : isValid
            ? 'bg-green-50 border border-green-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/20'
            : 'bg-slate-50 border border-slate-200 hover:border-indigo-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
        }
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        ${className}
      `}
      {...props}
    >
      {placeholder && (
        <option value="" disabled>{placeholder}</option>
      )}
      {options.map((opt) => (
        <option 
          key={typeof opt === 'string' ? opt : opt.value} 
          value={typeof opt === 'string' ? opt : opt.value}
        >
          {typeof opt === 'string' ? opt : opt.label}
        </option>
      ))}
    </select>
  );
};

const ValidationExports = {
  FieldError,
  FieldSuccess,
  FieldHint,
  RequiredIndicator,
  FormField,
  ValidationSummary,
  WarningBanner,
  SuccessBanner,
  ValidationStatus,
  ValidatedInput,
  ValidatedTextarea,
  ValidatedSelect
};

export default ValidationExports;
