import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

function Input({
  id,
  label,
  type = 'text',
  error,
  helperText,
  required = false,
  as = 'input',
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || props.name;
  const Component = as;
  const isPasswordField = as === 'input' && type === 'password';
  const resolvedType = isPasswordField && showPassword ? 'text' : type;

  const controlClasses = [
    'form-control',
    error ? 'form-control-error' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="form-group">
      {label && (
        <label htmlFor={inputId} className="form-label">
          {label}
          {required && <span className="form-required">*</span>}
        </label>
      )}
      <div className="input-wrapper">
        <Component
          id={inputId}
          type={as === 'input' ? resolvedType : undefined}
          className={controlClasses}
          style={isPasswordField ? { paddingRight: '2.5rem' } : undefined}
          {...props}
        />
        {isPasswordField && (
          <button
            type="button"
            className="input-toggle-btn"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
      {error && <span className="form-error-text">{error}</span>}
      {!error && helperText && (
        <span className="form-helper-text">{helperText}</span>
      )}
    </div>
  );
}

export default Input;
