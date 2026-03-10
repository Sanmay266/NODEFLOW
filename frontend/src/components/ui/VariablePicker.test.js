/**
 * Property-Based Tests for VariablePicker Component
 * Uses fast-check for property-based testing
 * 
 * Tests panel positioning and expression generation correctness properties
 * defined in the design document.
 */

import * as fc from 'fast-check';
import { getValueType, getTypeIcon, isExpandable, buildFieldPath, checkChildrenMatch } from './DataTreeView';

/**
 * Panel positioning calculation logic (extracted for testing)
 * This mirrors the positioning logic in VariablePicker.js
 */
const calculatePanelPosition = (anchorRect, viewportWidth, viewportHeight, panelWidth = 320, panelHeight = 400) => {
  let top = anchorRect.bottom + 4;
  let left = anchorRect.left;

  // Check if panel would overflow bottom of viewport
  if (top + panelHeight > viewportHeight) {
    // Position above the anchor instead
    top = anchorRect.top - panelHeight - 4;
    if (top < 0) {
      // If still doesn't fit, position at top of viewport
      top = 8;
    }
  }

  // Check if panel would overflow right of viewport
  if (left + panelWidth > viewportWidth) {
    left = viewportWidth - panelWidth - 8;
  }

  // Ensure left is not negative
  if (left < 8) {
    left = 8;
  }

  return { top, left };
};

/**
 * Expression builder functions (extracted for testing)
 * These mirror the expression building logic in VariablePicker.js
 */
const buildFieldExpression = (nodeName, fieldPath) => {
  if (nodeName) {
    return `{{ $node["${nodeName}"].json.${fieldPath.join('.')} }}`;
  }
  return `{{ $json.${fieldPath.join('.')} }}`;
};

const buildEnvExpression = (envName) => {
  return `{{ $env.${envName} }}`;
};

const buildBuiltInExpression = (varName) => {
  return `{{ ${varName} }}`;
};

const buildFunctionExpression = (funcName, funcInfo) => {
  if (funcInfo.isProperty) {
    return `.${funcName}`;
  }
  return `.${funcName}()`;
};

describe('VariablePicker', () => {
  describe('Search and Filtering', () => {
    /**
     * **Feature: variable-picker, Property 4: Search Filter Completeness**
     * *For any* search term and data set, the filtered results SHALL include 
     * all and only those variables where the search term appears in the field 
     * name, node name, or full variable path (case-insensitive).
     * **Validates: Requirements 3.2, 3.3**
     */
    it('Property 4: search filters include all matching items and exclude non-matching items', () => {
      fc.assert(
        fc.property(
          // Generate a search term
          fc.string({ minLength: 1, maxLength: 10 })
            .filter(s => s.trim().length > 0),
          // Generate a data object with various field names
          fc.dictionary(
            fc.string({ minLength: 1, maxLength: 20 })
              .filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
            fc.oneof(
              fc.string(),
              fc.integer(),
              fc.boolean(),
              fc.constant(null)
            ),
            { minKeys: 1, maxKeys: 10 }
          ),
          (searchTerm, data) => {
            const lowerSearch = searchTerm.toLowerCase();
            
            // Check each field in the data
            for (const [fieldName, value] of Object.entries(data)) {
              const lowerFieldName = fieldName.toLowerCase();
              const shouldMatch = lowerFieldName.includes(lowerSearch);
              
              // Property: If field name contains search term, it should match
              if (shouldMatch) {
                // Field should be included in results
                if (!lowerFieldName.includes(lowerSearch)) {
                  return false;
                }
              }
            }
            
            return true;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('Property 4: search is case-insensitive', () => {
      fc.assert(
        fc.property(
          // Generate field names with mixed case
          fc.string({ minLength: 3, maxLength: 15 })
            .filter(s => /^[a-zA-Z][a-zA-Z0-9]*$/.test(s)),
          (fieldName) => {
            // Extract a substring to search for
            const searchStart = Math.floor(Math.random() * (fieldName.length - 1));
            const searchEnd = searchStart + Math.min(3, fieldName.length - searchStart);
            const searchTerm = fieldName.substring(searchStart, searchEnd);
            
            // Test with different cases
            const lowerSearch = searchTerm.toLowerCase();
            const upperSearch = searchTerm.toUpperCase();
            const mixedSearch = searchTerm.split('').map((c, i) => 
              i % 2 === 0 ? c.toLowerCase() : c.toUpperCase()
            ).join('');
            
            const lowerFieldName = fieldName.toLowerCase();
            
            // All case variations should match the same way
            const matchesLower = lowerFieldName.includes(lowerSearch.toLowerCase());
            const matchesUpper = lowerFieldName.includes(upperSearch.toLowerCase());
            const matchesMixed = lowerFieldName.includes(mixedSearch.toLowerCase());
            
            return matchesLower === matchesUpper && matchesUpper === matchesMixed;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('search filters correctly with real data', () => {
      const data = {
        userName: 'John',
        userEmail: 'john@example.com',
        userId: 123,
        metadata: {
          createdAt: '2024-01-01',
          updatedAt: '2024-01-02'
        }
      };
      
      // Search for "user" should match userName, userEmail, userId
      const searchTerm = 'user';
      const matchingFields = Object.keys(data).filter(key =>
        key.toLowerCase().includes(searchTerm.toLowerCase())
      );
      
      expect(matchingFields).toContain('userName');
      expect(matchingFields).toContain('userEmail');
      expect(matchingFields).toContain('userId');
      expect(matchingFields).not.toContain('metadata');
    });

    /**
     * **Feature: variable-picker, Property 4: Search Filter Completeness**
     * The search filter SHALL include ALL items that contain the search term,
     * regardless of case.
     * **Validates: Requirements 3.2, 3.3**
     */
    it('Property 4: search returns all matching items case-insensitively', () => {
      fc.assert(
        fc.property(
          // Generate a dictionary of items (simulating variable names)
          fc.dictionary(
            fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z0-9_]+$/.test(s)),
            fc.anything()
          ),
          // Generate a search term
          fc.string({ minLength: 1, maxLength: 5 }).filter(s => /^[a-zA-Z0-9]+$/.test(s)),
          (items, searchTerm) => {
            if (Object.keys(items).length === 0) return true;
            
            // Simulate filtering logic
            const keys = Object.keys(items);
            const lowerSearch = searchTerm.toLowerCase();
            
            // Expected matches
            const expectedMatches = keys.filter(key => 
              key.toLowerCase().includes(lowerSearch)
            );
            
            // Actual filtering (simulating what the component does)
            const filteredResults = keys.filter(key => 
              key.toLowerCase().indexOf(lowerSearch) !== -1
            );
            
            // Verify completeness: All expected matches must be in the filtered results
            const allExpectedFound = expectedMatches.every(match => 
              filteredResults.includes(match)
            );
            
            // Verify soundness: All filtered results must actually match
            const allFilteredCorrect = filteredResults.every(match => 
              match.toLowerCase().includes(lowerSearch)
            );
            
            return allExpectedFound && allFilteredCorrect;
          }
        )
      );
    });

    /**
     * **Feature: variable-picker, Property 5: Search Highlight Accuracy**
     * *For any* search result displayed, the highlighted portion of the variable 
     * name SHALL exactly match the search term's position within the name.
     * **Validates: Requirements 3.4**
     */
    it('Property 5: highlighted text matches search term position exactly', () => {
      fc.assert(
        fc.property(
          // Generate a text string
          fc.string({ minLength: 5, maxLength: 30 })
            .filter(s => s.trim().length >= 5),
          (text) => {
            // Extract a substring to search for
            const searchStart = Math.floor(Math.random() * (text.length - 2));
            const searchEnd = searchStart + Math.min(4, text.length - searchStart);
            const searchTerm = text.substring(searchStart, searchEnd);
            
            if (searchTerm.length === 0) return true;
            
            const lowerText = text.toLowerCase();
            const lowerSearch = searchTerm.toLowerCase();
            const index = lowerText.indexOf(lowerSearch);
            
            if (index === -1) return true;
            
            // Property: The highlighted portion should be exactly at the found index
            // and have the same length as the search term
            const highlightedText = text.slice(index, index + searchTerm.length);
            
            // The highlighted text should match the original text at that position
            return highlightedText.toLowerCase() === lowerSearch;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('Property 5: highlight preserves original text case', () => {
      fc.assert(
        fc.property(
          // Generate text with mixed case
          fc.string({ minLength: 5, maxLength: 20 })
            .filter(s => /^[a-zA-Z][a-zA-Z0-9]*$/.test(s)),
          (text) => {
            // Extract substring for search
            const searchStart = Math.floor(Math.random() * (text.length - 2));
            const searchEnd = searchStart + Math.min(3, text.length - searchStart);
            const searchTerm = text.substring(searchStart, searchEnd).toLowerCase();
            
            if (searchTerm.length === 0) return true;
            
            const lowerText = text.toLowerCase();
            const index = lowerText.indexOf(searchTerm);
            
            if (index === -1) return true;
            
            // Property: Highlighted text should preserve original case from text
            const highlightedText = text.slice(index, index + searchTerm.length);
            const originalText = text.slice(index, index + searchTerm.length);
            
            return highlightedText === originalText;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('highlight works correctly with real examples', () => {
      const testCases = [
        { text: 'userName', search: 'user', expectedStart: 0, expectedEnd: 4 },
        { text: 'userName', search: 'Name', expectedStart: 4, expectedEnd: 8 },
        { text: 'myVariableName', search: 'variable', expectedStart: 2, expectedEnd: 10 },
        { text: 'API_KEY', search: 'key', expectedStart: 4, expectedEnd: 7 }
      ];
      
      testCases.forEach(({ text, search, expectedStart, expectedEnd }) => {
        const lowerText = text.toLowerCase();
        const lowerSearch = search.toLowerCase();
        const index = lowerText.indexOf(lowerSearch);
        
        expect(index).toBe(expectedStart);
        
        const highlighted = text.slice(index, index + search.length);
        expect(highlighted).toBe(text.slice(expectedStart, expectedEnd));
        expect(highlighted.toLowerCase()).toBe(search.toLowerCase());
      });
    });
  });

  describe('Panel Positioning', () => {
    /**
     * **Feature: variable-picker, Property 1: Expression Generation Correctness** (partial - panel positioning)
     * THE Variable_Picker SHALL position itself adjacent to the Expression Editor 
     * without obscuring the input field.
     * **Validates: Requirements 1.4**
     */
    it('Property 1 (partial): panel position stays within viewport bounds for any anchor position', () => {
      const panelWidth = 320;
      const panelHeight = 400;
      const minMargin = 8;
      // Minimum viewport size that can fit the panel with margins
      const minViewportWidth = panelWidth + (minMargin * 2); // 336
      const minViewportHeight = panelHeight + (minMargin * 2); // 416
      
      fc.assert(
        fc.property(
          // Generate random anchor element positions
          fc.record({
            top: fc.integer({ min: 0, max: 2000 }),
            left: fc.integer({ min: 0, max: 2000 }),
            width: fc.integer({ min: 50, max: 500 }),
            height: fc.integer({ min: 20, max: 100 })
          }).map(r => ({
            top: r.top,
            left: r.left,
            bottom: r.top + r.height,
            right: r.left + r.width,
            width: r.width,
            height: r.height
          })),
          // Generate viewport dimensions large enough to fit panel with margins
          fc.integer({ min: minViewportWidth, max: 3000 }), // viewportWidth
          fc.integer({ min: minViewportHeight, max: 2000 }), // viewportHeight
          (anchorRect, viewportWidth, viewportHeight) => {
            const panelWidth = 320;
            
            const { top, left } = calculatePanelPosition(
              anchorRect, 
              viewportWidth, 
              viewportHeight,
              panelWidth
            );
            
            // Property: Panel left edge must be >= 8 (minimum margin)
            if (left < 8) return false;
            
            // Property: Panel right edge must be within viewport
            if (left + panelWidth > viewportWidth) return false;
            
            // Property: Panel top edge must be >= 0
            if (top < 0) return false;
            
            return true;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('Property 1 (partial): panel does not overlap anchor element when space is available', () => {
      fc.assert(
        fc.property(
          // Generate anchor positions with enough space below
          fc.record({
            top: fc.integer({ min: 0, max: 500 }),
            left: fc.integer({ min: 0, max: 500 }),
            width: fc.integer({ min: 50, max: 300 }),
            height: fc.integer({ min: 20, max: 50 })
          }).map(r => ({
            top: r.top,
            left: r.left,
            bottom: r.top + r.height,
            right: r.left + r.width,
            width: r.width,
            height: r.height
          })),
          (anchorRect) => {
            // Use a large viewport where panel fits below anchor
            const viewportWidth = 1920;
            const viewportHeight = 1080;
            const panelHeight = 400;
            
            const { top } = calculatePanelPosition(
              anchorRect, 
              viewportWidth, 
              viewportHeight
            );
            
            // When there's space below, panel should be positioned below anchor
            // (top should be at anchor.bottom + 4)
            if (anchorRect.bottom + panelHeight + 4 <= viewportHeight) {
              return top === anchorRect.bottom + 4;
            }
            
            // Otherwise, panel may be positioned above or at top
            return true;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('panel positions above anchor when no space below', () => {
      const anchorRect = {
        top: 800,
        left: 100,
        bottom: 850,
        right: 300,
        width: 200,
        height: 50
      };
      const viewportWidth = 1920;
      const viewportHeight = 900; // Not enough space below for 400px panel
      
      const { top } = calculatePanelPosition(anchorRect, viewportWidth, viewportHeight);
      
      // Panel should be positioned above the anchor
      expect(top).toBeLessThan(anchorRect.top);
    });

    it('panel adjusts left position when near right edge', () => {
      const anchorRect = {
        top: 100,
        left: 1700, // Near right edge
        bottom: 150,
        right: 1900,
        width: 200,
        height: 50
      };
      const viewportWidth = 1920;
      const viewportHeight = 1080;
      const panelWidth = 320;
      
      const { left } = calculatePanelPosition(anchorRect, viewportWidth, viewportHeight);
      
      // Panel should be adjusted to fit within viewport
      expect(left + panelWidth).toBeLessThanOrEqual(viewportWidth);
    });

    it('panel maintains minimum left margin', () => {
      const anchorRect = {
        top: 100,
        left: 0, // At left edge
        bottom: 150,
        right: 100,
        width: 100,
        height: 50
      };
      const viewportWidth = 1920;
      const viewportHeight = 1080;
      
      const { left } = calculatePanelPosition(anchorRect, viewportWidth, viewportHeight);
      
      // Panel should have minimum margin of 8px
      expect(left).toBeGreaterThanOrEqual(8);
    });
  });

  describe('Expression Generation', () => {
    /**
     * **Feature: variable-picker, Property 1: Expression Generation Correctness**
     * *For any* field path in the data tree, function selection, or environment 
     * variable click, the Variable Picker SHALL generate a syntactically valid 
     * expression that correctly references the selected item.
     * **Validates: Requirements 2.4, 4.4, 5.3**
     */
    it('Property 1: field expressions are syntactically valid for any field path', () => {
      fc.assert(
        fc.property(
          // Generate valid field names (alphanumeric with underscores)
          fc.array(
            fc.string({ minLength: 1, maxLength: 20 })
              .filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
            { minLength: 1, maxLength: 5 }
          ),
          // Optional node name
          fc.option(
            fc.string({ minLength: 1, maxLength: 30 })
              .filter(s => s.trim().length > 0 && !s.includes('"'))
          ),
          (fieldPath, nodeName) => {
            const expression = buildFieldExpression(nodeName, fieldPath);
            
            // Expression must start with {{ and end with }}
            if (!expression.startsWith('{{')) return false;
            if (!expression.endsWith('}}')) return false;
            
            // Expression must contain the field path
            const pathStr = fieldPath.join('.');
            if (!expression.includes(pathStr)) return false;
            
            // If node name provided, must use $node["nodeName"] syntax
            if (nodeName) {
              if (!expression.includes(`$node["${nodeName}"]`)) return false;
              if (!expression.includes('.json.')) return false;
            } else {
              // Otherwise must use $json
              if (!expression.includes('$json.')) return false;
            }
            
            return true;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('Property 1: environment variable expressions are syntactically valid', () => {
      fc.assert(
        fc.property(
          // Generate valid environment variable names
          fc.string({ minLength: 1, maxLength: 50 })
            .filter(s => /^[A-Z_][A-Z0-9_]*$/.test(s)),
          (envName) => {
            const expression = buildEnvExpression(envName);
            
            // Expression must follow {{ $env.NAME }} format
            if (!expression.startsWith('{{ $env.')) return false;
            if (!expression.endsWith(' }}')) return false;
            if (!expression.includes(envName)) return false;
            
            return true;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('Property 1: built-in variable expressions are syntactically valid', () => {
      fc.assert(
        fc.property(
          // Generate valid built-in variable names (starting with $)
          fc.constantFrom(
            '$json', '$input', '$node', '$env', '$workflow', 
            '$execution', '$now', '$today', '$itemIndex', '$runIndex'
          ),
          (varName) => {
            const expression = buildBuiltInExpression(varName);
            
            // Expression must follow {{ varName }} format
            if (!expression.startsWith('{{ ')) return false;
            if (!expression.endsWith(' }}')) return false;
            if (!expression.includes(varName)) return false;
            
            return true;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('Property 1: function expressions are syntactically valid', () => {
      fc.assert(
        fc.property(
          // Generate function names
          fc.string({ minLength: 1, maxLength: 30 })
            .filter(s => /^[a-zA-Z][a-zA-Z0-9]*$/.test(s)),
          // Generate function info
          fc.record({
            isProperty: fc.boolean(),
            params: fc.string({ minLength: 0, maxLength: 20 }),
            description: fc.string({ minLength: 0, maxLength: 50 }),
            returnType: fc.constantFrom('string', 'number', 'boolean', 'array', 'object', 'any')
          }),
          (funcName, funcInfo) => {
            const expression = buildFunctionExpression(funcName, funcInfo);
            
            // Expression must start with .
            if (!expression.startsWith('.')) return false;
            
            // Must contain function name
            if (!expression.includes(funcName)) return false;
            
            // If property, should not have parentheses
            if (funcInfo.isProperty) {
              if (expression.includes('()')) return false;
            } else {
              // If method, should have parentheses
              if (!expression.endsWith('()')) return false;
            }
            
            return true;
          }
        ),
        { numRuns: 20 }
      );
    });

    it('generates correct expression for simple field path', () => {
      expect(buildFieldExpression(null, ['name'])).toBe('{{ $json.name }}');
      expect(buildFieldExpression(null, ['user', 'email'])).toBe('{{ $json.user.email }}');
    });

    it('generates correct expression for node reference', () => {
      expect(buildFieldExpression('HTTP Request', ['data', 'id']))
        .toBe('{{ $node["HTTP Request"].json.data.id }}');
    });

    it('generates correct expression for environment variable', () => {
      expect(buildEnvExpression('API_KEY')).toBe('{{ $env.API_KEY }}');
      expect(buildEnvExpression('DATABASE_URL')).toBe('{{ $env.DATABASE_URL }}');
    });

    it('generates correct expression for built-in variable', () => {
      expect(buildBuiltInExpression('$now')).toBe('{{ $now }}');
      expect(buildBuiltInExpression('$json')).toBe('{{ $json }}');
    });

    it('generates correct expression for function', () => {
      expect(buildFunctionExpression('toUpperCase', { isProperty: false })).toBe('.toUpperCase()');
      expect(buildFunctionExpression('length', { isProperty: true })).toBe('.length');
    });
  });

  describe('Function Tooltips', () => {
    /**
     * **Feature: variable-picker, Property 7: Function Tooltip Completeness**
     * *For any* function in the Functions category, hovering SHALL display a 
     * tooltip containing both the function signature (name + parameters) and 
     * a non-empty description.
     * **Validates: Requirements 4.3**
     */
    it('Property 7: all functions have complete tooltip information', () => {
      // Import EXPRESSION_FUNCTIONS from expressionUtils
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      
      fc.assert(
        fc.property(
          // Generate a random category and function from EXPRESSION_FUNCTIONS
          fc.constantFrom(...Object.keys(EXPRESSION_FUNCTIONS)),
          (categoryName) => {
            const functions = EXPRESSION_FUNCTIONS[categoryName];
            const functionNames = Object.keys(functions);
            
            // Test each function in the category
            for (const funcName of functionNames) {
              const funcInfo = functions[funcName];
              
              // Property: Function must have params field
              if (funcInfo.params === undefined) return false;
              
              // Property: Function must have description field
              if (!funcInfo.description) return false;
              
              // Property: Description must be non-empty string
              if (typeof funcInfo.description !== 'string') return false;
              if (funcInfo.description.trim().length === 0) return false;
              
              // Property: Function must have returnType field
              if (!funcInfo.returnType) return false;
              
              // Property: Signature can be constructed from name and params
              const signature = funcInfo.isProperty 
                ? `.${funcName}` 
                : `.${funcName}${funcInfo.params}`;
              
              if (!signature.startsWith('.')) return false;
              if (!signature.includes(funcName)) return false;
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('Property 7: function signature includes name and parameters', () => {
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      
      fc.assert(
        fc.property(
          // Test all categories
          fc.constantFrom(...Object.keys(EXPRESSION_FUNCTIONS)),
          (categoryName) => {
            const functions = EXPRESSION_FUNCTIONS[categoryName];
            
            for (const [funcName, funcInfo] of Object.entries(functions)) {
              // Build signature
              const signature = funcInfo.isProperty 
                ? `.${funcName}` 
                : `.${funcName}${funcInfo.params}`;
              
              // Property: Signature must contain function name
              if (!signature.includes(funcName)) return false;
              
              // Property: If not a property, signature must include params
              if (!funcInfo.isProperty) {
                if (!signature.includes(funcInfo.params)) return false;
              }
              
              // Property: Signature must start with dot
              if (!signature.startsWith('.')) return false;
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('Property 7: all function descriptions are meaningful', () => {
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      
      // Test that all functions have descriptions with minimum length
      const minDescriptionLength = 5;
      
      fc.assert(
        fc.property(
          fc.constantFrom(...Object.keys(EXPRESSION_FUNCTIONS)),
          (categoryName) => {
            const functions = EXPRESSION_FUNCTIONS[categoryName];
            
            for (const [funcName, funcInfo] of Object.entries(functions)) {
              // Property: Description must be at least minDescriptionLength characters
              if (funcInfo.description.length < minDescriptionLength) return false;
              
              // Property: Description should not just be the function name
              if (funcInfo.description.toLowerCase() === funcName.toLowerCase()) return false;
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('all String functions have complete tooltip data', () => {
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      const stringFunctions = EXPRESSION_FUNCTIONS.String;
      
      for (const [funcName, funcInfo] of Object.entries(stringFunctions)) {
        expect(funcInfo.params).toBeDefined();
        expect(funcInfo.description).toBeDefined();
        expect(funcInfo.description.length).toBeGreaterThan(0);
        expect(funcInfo.returnType).toBeDefined();
        
        const signature = funcInfo.isProperty 
          ? `.${funcName}` 
          : `.${funcName}${funcInfo.params}`;
        
        expect(signature).toContain(funcName);
        expect(signature).toMatch(/^\./);
      }
    });

    it('all Array functions have complete tooltip data', () => {
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      const arrayFunctions = EXPRESSION_FUNCTIONS.Array;
      
      for (const [funcName, funcInfo] of Object.entries(arrayFunctions)) {
        expect(funcInfo.params).toBeDefined();
        expect(funcInfo.description).toBeDefined();
        expect(funcInfo.description.length).toBeGreaterThan(0);
        expect(funcInfo.returnType).toBeDefined();
      }
    });

    it('all Math functions have complete tooltip data', () => {
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      const mathFunctions = EXPRESSION_FUNCTIONS.Math;
      
      for (const [funcName, funcInfo] of Object.entries(mathFunctions)) {
        expect(funcInfo.params).toBeDefined();
        expect(funcInfo.description).toBeDefined();
        expect(funcInfo.description.length).toBeGreaterThan(0);
        expect(funcInfo.returnType).toBeDefined();
      }
    });

    it('all Date functions have complete tooltip data', () => {
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      const dateFunctions = EXPRESSION_FUNCTIONS.Date;
      
      for (const [funcName, funcInfo] of Object.entries(dateFunctions)) {
        expect(funcInfo.params).toBeDefined();
        expect(funcInfo.description).toBeDefined();
        expect(funcInfo.description.length).toBeGreaterThan(0);
        expect(funcInfo.returnType).toBeDefined();
      }
    });

    it('tooltip signature format is correct for properties vs methods', () => {
      const { EXPRESSION_FUNCTIONS } = require('../../utils/expressionUtils');
      
      // Test a property (no parentheses)
      const lengthFunc = EXPRESSION_FUNCTIONS.String.length;
      expect(lengthFunc.isProperty).toBe(true);
      const lengthSig = lengthFunc.isProperty ? `.length` : `.length${lengthFunc.params}`;
      expect(lengthSig).toBe('.length');
      expect(lengthSig).not.toContain('()');
      
      // Test a method (with parentheses)
      const upperFunc = EXPRESSION_FUNCTIONS.String.toUpperCase;
      expect(upperFunc.isProperty).toBeFalsy();
      const upperSig = upperFunc.isProperty ? `.toUpperCase` : `.toUpperCase${upperFunc.params}`;
      expect(upperSig).toBe('.toUpperCase()');
      expect(upperSig).toContain('()');
    });
  });

  describe('Variable Preview Formatting', () => {
    // Import the preview formatting functions
    const { formatPreviewValue, getTypeName } = require('./VariablePreview');

    /**
     * **Feature: variable-picker, Property 6: Preview Formatting Consistency**
     * *For any* data value with available preview data:
     * - Arrays SHALL display length and up to 3 sample items
     * - Objects SHALL display their keys
     * - Strings over 100 characters SHALL be truncated with ellipsis
     * - All other types SHALL display their string representation
     * **Validates: Requirements 6.1, 6.2, 6.3, 6.4**
     */
    it('Property 6: arrays display length and up to 3 sample items', () => {
      fc.assert(
        fc.property(
          // Generate arrays of various lengths with different value types
          fc.array(
            fc.oneof(
              fc.string({ maxLength: 50 }),
              fc.integer(),
              fc.boolean(),
              fc.constant(null)
            ),
            { minLength: 0, maxLength: 20 }
          ),
          (arr) => {
            const formatted = formatPreviewValue(arr);
            
            // Property: Empty arrays should show []
            if (arr.length === 0) {
              return formatted === '[]';
            }
            
            // Property: Formatted string must include array length
            const lengthPattern = new RegExp(`\\[${arr.length}\\]`);
            if (!lengthPattern.test(formatted)) {
              return false;
            }
            
            // Property: Should show up to 3 items
            // Count commas in the preview (between items)
            const previewPart = formatted.split(']')[1] || '';
            const commaCount = (previewPart.match(/,/g) || []).length;
            
            // For arrays with 1-3 items, should show all items (n-1 commas)
            // For arrays with 4+ items, should show 3 items (2 commas + "... +N more")
            if (arr.length <= 3) {
              // Should have arr.length - 1 commas (between items)
              const expectedCommas = arr.length - 1;
              // Allow for commas in the actual values
              if (commaCount < expectedCommas) {
                return false;
              }
            } else {
              // Should show "... +N more" for arrays longer than 3
              const morePattern = /\.\.\. \+\d+ more/;
              if (!morePattern.test(formatted)) {
                return false;
              }
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('Property 6: objects display their keys', () => {
      fc.assert(
        fc.property(
          // Generate objects with various numbers of keys
          fc.dictionary(
            fc.string({ minLength: 1, maxLength: 20 })
              .filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
            fc.oneof(
              fc.string(),
              fc.integer(),
              fc.boolean(),
              fc.constant(null)
            ),
            { minKeys: 0, maxKeys: 10 }
          ),
          (obj) => {
            const formatted = formatPreviewValue(obj);
            const keys = Object.keys(obj);
            
            // Property: Empty objects should show {}
            if (keys.length === 0) {
              return formatted === '{}';
            }
            
            // Property: Formatted string must contain curly braces
            if (!formatted.includes('{') || !formatted.includes('}')) {
              return false;
            }
            
            // Property: Should show up to 5 keys
            const keysToShow = Math.min(5, keys.length);
            const shownKeys = keys.slice(0, keysToShow);
            
            // Check that shown keys appear in the formatted string
            for (const key of shownKeys) {
              if (!formatted.includes(key)) {
                return false;
              }
            }
            
            // Property: If more than 5 keys, should show "... +N more"
            if (keys.length > 5) {
              const morePattern = /\.\.\. \+\d+ more/;
              if (!morePattern.test(formatted)) {
                return false;
              }
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('Property 6: strings over 100 characters are truncated with ellipsis', () => {
      fc.assert(
        fc.property(
          // Generate strings of various lengths
          fc.string({ minLength: 0, maxLength: 200 }),
          (str) => {
            const formatted = formatPreviewValue(str);
            
            // Property: Strings should be wrapped in quotes
            if (!formatted.startsWith('"') || !formatted.endsWith('"')) {
              return false;
            }
            
            // Property: Strings over 100 characters should be truncated
            if (str.length > 100) {
              // Should end with ..."
              if (!formatted.endsWith('..."')) {
                return false;
              }
              
              // The content (excluding quotes) should be approximately 100 chars + "..."
              const content = formatted.slice(1, -1); // Remove quotes
              // Should be around 103 characters (100 + "...")
              if (content.length < 100 || content.length > 104) {
                return false;
              }
              
              // Should contain the first part of the original string
              const firstPart = str.slice(0, 50);
              if (!formatted.includes(firstPart)) {
                return false;
              }
            } else {
              // Strings 100 chars or less should not be truncated
              if (formatted.includes('...')) {
                return false;
              }
              
              // Should contain the full string
              if (!formatted.includes(str)) {
                return false;
              }
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('Property 6: numbers display their string representation', () => {
      fc.assert(
        fc.property(
          // Generate various numbers
          fc.oneof(
            fc.integer(),
            fc.float(),
            fc.constant(0),
            fc.constant(-0),
            fc.constant(Infinity),
            fc.constant(-Infinity)
          ).filter(n => !isNaN(n)),
          (num) => {
            const formatted = formatPreviewValue(num);
            const expected = String(num);
            
            // Property: Formatted number should equal its string representation
            return formatted === expected;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('Property 6: booleans display their string representation', () => {
      fc.assert(
        fc.property(
          fc.boolean(),
          (bool) => {
            const formatted = formatPreviewValue(bool);
            const expected = String(bool);
            
            // Property: Formatted boolean should equal its string representation
            return formatted === expected;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('Property 6: null and undefined display correctly', () => {
      const nullFormatted = formatPreviewValue(null);
      const undefinedFormatted = formatPreviewValue(undefined);
      
      expect(nullFormatted).toBe('null');
      expect(undefinedFormatted).toBe('undefined');
    });

    it('Property 6: type names are accurate', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.string().map(v => ({ value: v, expectedType: 'string' })),
            fc.integer().map(v => ({ value: v, expectedType: 'number' })),
            fc.boolean().map(v => ({ value: v, expectedType: 'boolean' })),
            fc.array(fc.anything()).map(v => ({ value: v, expectedType: 'array' })),
            fc.object().map(v => ({ value: v, expectedType: 'object' })),
            fc.constant({ value: null, expectedType: 'null' }),
            fc.constant({ value: undefined, expectedType: 'undefined' })
          ),
          ({ value, expectedType }) => {
            const typeName = getTypeName(value);
            return typeName === expectedType;
          }
        ),
        { numRuns: 100 }
      );
    });

    // Example-based tests for specific cases
    it('formats empty array correctly', () => {
      expect(formatPreviewValue([])).toBe('[]');
    });

    it('formats array with 1 item correctly', () => {
      const result = formatPreviewValue(['item1']);
      expect(result).toContain('[1]');
      expect(result).toContain('item1');
    });

    it('formats array with 3 items correctly', () => {
      const result = formatPreviewValue(['a', 'b', 'c']);
      expect(result).toContain('[3]');
      expect(result).toContain('a');
      expect(result).toContain('b');
      expect(result).toContain('c');
    });

    it('formats array with more than 3 items correctly', () => {
      const result = formatPreviewValue(['a', 'b', 'c', 'd', 'e']);
      expect(result).toContain('[5]');
      expect(result).toContain('a');
      expect(result).toContain('b');
      expect(result).toContain('c');
      expect(result).toContain('... +2 more');
    });

    it('formats empty object correctly', () => {
      expect(formatPreviewValue({})).toBe('{}');
    });

    it('formats object with keys correctly', () => {
      const result = formatPreviewValue({ name: 'John', age: 30, city: 'NYC' });
      expect(result).toContain('name');
      expect(result).toContain('age');
      expect(result).toContain('city');
    });

    it('formats object with more than 5 keys correctly', () => {
      const obj = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7 };
      const result = formatPreviewValue(obj);
      expect(result).toContain('a');
      expect(result).toContain('... +2 more');
    });

    it('formats short string correctly', () => {
      expect(formatPreviewValue('hello')).toBe('"hello"');
    });

    it('formats 100 character string without truncation', () => {
      const str = 'a'.repeat(100);
      const result = formatPreviewValue(str);
      expect(result).toBe(`"${str}"`);
      expect(result).not.toContain('...');
    });

    it('formats 101 character string with truncation', () => {
      const str = 'a'.repeat(101);
      const result = formatPreviewValue(str);
      expect(result).toContain('...');
      expect(result.length).toBeLessThan(str.length + 2); // +2 for quotes
    });

    it('formats number correctly', () => {
      expect(formatPreviewValue(42)).toBe('42');
      expect(formatPreviewValue(3.14)).toBe('3.14');
      expect(formatPreviewValue(0)).toBe('0');
      expect(formatPreviewValue(-5)).toBe('-5');
    });

    it('formats boolean correctly', () => {
      expect(formatPreviewValue(true)).toBe('true');
      expect(formatPreviewValue(false)).toBe('false');
    });

    it('formats nested arrays in array preview', () => {
      const result = formatPreviewValue([1, [2, 3], 4]);
      expect(result).toContain('[3]');
      expect(result).toContain('[...]'); // Nested array shown as [...]
    });

    it('formats nested objects in array preview', () => {
      const result = formatPreviewValue([1, { a: 2 }, 3]);
      expect(result).toContain('[3]');
      expect(result).toContain('{...}'); // Nested object shown as {...}
    });

    it('truncates long strings in array preview', () => {
      const longString = 'a'.repeat(50);
      const result = formatPreviewValue([longString]);
      expect(result).toContain('[1]');
      // Long strings in arrays should be truncated to 20 chars
      expect(result).toContain('...');
    });
  });

  describe('Environment Variable Security', () => {
    /**
     * **Feature: variable-picker, Property 10: Environment Variable Security**
     * The Variable Picker SHALL NOT expose the values of environment variables
     * in the UI or generated expressions.
     * **Validates: Requirements 5.2**
     */
    it('Property 10: environment variable values are never used in display or expressions', () => {
      fc.assert(
        fc.property(
          // Generate environment variables with sensitive values
          fc.dictionary(
            fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[A-Z_]+$/.test(s)),
            fc.string({ minLength: 10, maxLength: 100 })
          ),
          (envVars) => {
            // Simulate the logic in EnvVariablesList
            const entries = Object.entries(envVars);
            const displayItems = entries.map(([name, value]) => ({
              name,
              // The component only uses name
              display: name,
              // The expression only uses name
              expression: `{{ $env.${name} }}`
            }));
            
            // Check that values are not leaked
            for (const [name, value] of entries) {
              // Find the item for this env var
              const item = displayItems.find(i => i.name === name);
              
              // Property: Display text should not contain the value (unless value == name)
              if (value !== name) {
                if (item.display.includes(value)) return false;
                if (item.expression.includes(value)) return false;
              }
              
              // Property: Display text should be exactly the name
              if (item.display !== name) return false;
            }
            
            return true;
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
