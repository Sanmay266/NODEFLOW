/**
 * Secure Sandbox Executor using isolated-vm
 * Replaces deprecated vm2 library
 */

const ivm = require('isolated-vm');
const { SecureLogger } = require('./securityUtils');

const logger = new SecureLogger('SandboxExecutor');

/**
 * Execute user code in a secure isolated VM
 * @param {string} code - User code to execute
 * @param {object} context - Context object to pass to the code
 * @param {object} options - Execution options
 * @returns {Promise<any>} - Execution result
 */
async function executeInSandbox(code, context = {}, options = {}) {
  const {
    timeout = 5000,
    memoryLimit = 128, // MB
  } = options;

  let isolate;

  try {
    // Create a new isolate with memory limit
    isolate = new ivm.Isolate({ memoryLimit });

    // Create a new context within the isolate
    const ivmContext = await isolate.createContext();

    // Create a jail object to hold the context
    const jail = ivmContext.global;

    // Set up safe global objects
    await jail.set('global', jail.derefInto());

    // The isolate already has safe built-ins like Array, Object, Math, etc.
    // We just need to ensure they're accessible
    await ivmContext.eval(`
      // Ensure all standard built-ins are available
      this.Array = Array;
      this.Object = Object;
      this.String = String;
      this.Number = Number;
      this.Boolean = Boolean;
      this.Date = Date;
      this.Math = Math;
      this.JSON = JSON;
      
      // Bind console methods to external logger
      this.console = {
        log: (...args) => $0.applySync(undefined, ['log', ...args]),
        warn: (...args) => $0.applySync(undefined, ['warn', ...args]),
        error: (...args) => $0.applySync(undefined, ['error', ...args])
      };
      this.parseInt = parseInt;
      this.parseFloat = parseFloat;
      this.isNaN = isNaN;
      this.isFinite = isFinite;
    `, {
      arguments: [
        new ivm.Reference({
          log: (...args) => logger.log('SANDBOX:', ...args),
          warn: (...args) => logger.warn('SANDBOX:', ...args),
          error: (...args) => logger.error('SANDBOX:', ...args),
          applySync: (target, args) => {
            const [level, ...rest] = args;
            if (level === 'log') logger.log('SANDBOX:', ...rest);
            else if (level === 'warn') logger.warn('SANDBOX:', ...rest);
            else if (level === 'error') logger.error('SANDBOX:', ...rest);
          },
        }),
      ],
    });

    // Add console for debugging (logs will be captured)
    // console is already set up in the eval block above with correct bindings


    // Copy user context into the isolate
    for (const [key, value] of Object.entries(context)) {
      try {
        // Deep copy the value to prevent reference leaks
        const copy = new ivm.ExternalCopy(JSON.parse(JSON.stringify(value)));
        await jail.set(key, copy.copyInto());
      } catch (error) {
        logger.warn(`Failed to copy context key: ${key} `, error);
      }
    }

    // Wrap user code and return JSON string for objects
    // The user code should have a return statement
    const wrappedCode = `
      (function () {
        const __result__ = (function () {
          ${code}
        })();
        // Return JSON string for objects, primitives as-is
        if (__result__ !== null && __result__ !== undefined && typeof __result__ === 'object') {
          return JSON.stringify(__result__);
        }
        return __result__;
      })();
    `;

    // Compile and run the script with timeout
    const script = await isolate.compileScript(wrappedCode);
    const result = await script.run(ivmContext, { timeout });

    logger.log('Script execution result', {
      resultType: typeof result,
      hasResult: result !== undefined && result !== null,
      hasCopyMethod: result && typeof result.copy === 'function',
    });

    // Copy result back to main context
    let finalResult;
    if (result && typeof result.copy === 'function') {
      finalResult = await result.copy();
    } else {
      finalResult = result;
    }

    // If result is a JSON string, parse it
    if (typeof finalResult === 'string') {
      try {
        finalResult = JSON.parse(finalResult);
      } catch (e) {
        // Not JSON, return as-is
      }
    }

    logger.log('Final result after copy', {
      finalResultType: typeof finalResult,
      isObject: typeof finalResult === 'object',
    });
    // Log any console output


    return finalResult;

  } catch (error) {
    // Handle different error types
    if (error.message && error.message.includes('Script execution timed out')) {
      throw new Error(`Code execution timed out after ${timeout} ms`);
    } else if (error.message && error.message.includes('memory limit')) {
      throw new Error('Code execution exceeded memory limit');
    } else {
      throw new Error(`Code execution failed: ${error.message} `);
    }
  } finally {
    // Clean up the isolate
    if (isolate) {
      isolate.dispose();
    }
  }
}

/**
 * Execute a simple expression in a sandbox
 * @param {string} expression - Expression to evaluate
 * @param {object} context - Context object
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<any>} - Evaluation result
 */
async function evaluateExpression(expression, context = {}, timeout = 3000) {
  const code = `return (${expression}); `;
  return executeInSandbox(code, context, { timeout, memoryLimit: 64 });
}

/**
 * Execute a condition check in a sandbox
 * @param {string} condition - Condition to evaluate
 * @param {object} context - Context object
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<boolean>} - Condition result
 */
async function evaluateCondition(condition, context = {}, timeout = 3000) {
  const code = `return !!(${condition}); `;
  const result = await executeInSandbox(code, context, { timeout, memoryLimit: 64 });
  return Boolean(result);
}

module.exports = {
  executeInSandbox,
  evaluateExpression,
  evaluateCondition,
};
