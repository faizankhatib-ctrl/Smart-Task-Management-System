function Select({
  id,
  label,
  options = [],
  error,
  required = false,
  className = '',
  ...props
}) {
  const selectId = id || props.name;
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
        <label htmlFor={selectId} className="form-label">
          {label}
          {required && <span className="form-required">*</span>}
        </label>
      )}
      <select id={selectId} className={controlClasses} {...props}>
        {options.map((opt) => {
          const value = typeof opt === 'string' ? opt : opt.value;
          const text = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
      {error && <span className="form-error-text">{error}</span>}
    </div>
  );
}

export default Select;
