/**
 * XML Parser Node - Parse XML to JSON and convert JSON to XML
 */

const ActionNode = require('../ActionNode');

class XmlParserNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
  }

  updateConfig(config = {}) {
    this.config = config;
    this.operation = config.operation || 'xmlToJson';
  }

  async performExecution(inputs, context) {
    const inputData = this.extractInputData(inputs);
    
    try {
      let result;
      if (this.operation === 'xmlToJson') {
        result = await this.xmlToJson(inputData, context);
      } else if (this.operation === 'jsonToXml') {
        result = await this.jsonToXml(inputData, context);
      } else {
        throw this.createStructuredError(
          'UNSUPPORTED_OPERATION',
          `Unsupported operation: ${this.operation}`,
          `The operation '${this.operation}' is not supported. Valid operations are: xmlToJson, jsonToXml`,
          false,
          { operation: this.operation }
        );
      }

      const outputField = this.config.outputField || 'result';
      return { success: true, operation: this.operation, [outputField]: result };
    } catch (error) {
      this.logger.error('XML Parser operation failed', error);
      
      // If already a structured error, rethrow
      if (error.errorCode) {
        throw error;
      }
      
      // Convert to structured error
      throw this.createStructuredError(
        'PARSING_FAILED',
        `XML Parser ${this.operation} failed: ${error.message}`,
        'Failed to parse XML or convert JSON. Check your input format and syntax.',
        true, // Retryable if input changes
        { operation: this.operation, originalError: error.message }
      );
    }
  }

  /**
   * Create a structured error with proper categorization
   */
  createStructuredError(errorCode, message, userMessage, retryable, debugInfo = {}) {
    const error = new Error(message);
    error.errorCode = errorCode;
    error.userMessage = userMessage;
    error.retryable = retryable;
    error.debugInfo = debugInfo;
    error.timestamp = new Date().toISOString();
    error.nodeId = this.id;
    error.nodeType = this.type;
    return error;
  }

  async xmlToJson(inputData, context) {
    // Get XML input
    let xml = this.config.xmlInput || '';
    if (this.config.inputField && inputData[this.config.inputField]) {
      xml = inputData[this.config.inputField];
    } else if (!xml && inputData.xml) {
      xml = inputData.xml;
    } else if (!xml && typeof inputData === 'string') {
      xml = inputData;
    }

    if (!xml) {
      throw this.createStructuredError(
        'MISSING_INPUT',
        'No XML input provided',
        'XML input is required. Provide XML data via the xmlInput field or connect a previous node.',
        false,
        { inputField: this.config.inputField }
      );
    }

    // Parse options
    const options = {
      explicitArray: this.config.explicitArray !== false ? false : true,
      ignoreAttributes: this.config.ignoreAttributes || false,
      attributeNamePrefix: this.config.attributeNamePrefix || '@_',
      textNodeName: this.config.textNodeName || '#text',
      ignoreDeclaration: this.config.ignoreDeclaration !== false,
      parseNumbers: this.config.parseNumbers !== false,
      parseBooleans: this.config.parseBooleans !== false,
      trimValues: this.config.trimValues !== false,
    };

    // Simple XML parser implementation
    return this.parseXml(xml, options);
  }

  parseXml(xml, options) {
    // Remove XML declaration if needed
    if (options.ignoreDeclaration) {
      xml = xml.replace(/<\?xml[^?]*\?>/gi, '');
    }
    
    // Remove comments
    xml = xml.replace(/<!--[\s\S]*?-->/g, '');
    
    // Trim
    xml = xml.trim();

    const parseNode = (str) => {
      str = str.trim();
      if (!str) return null;

      // Check for text content only
      if (!str.startsWith('<')) {
        let value = options.trimValues ? str.trim() : str;
        if (options.parseNumbers && !isNaN(value) && value !== '') {
          return parseFloat(value);
        }
        if (options.parseBooleans) {
          if (value.toLowerCase() === 'true') return true;
          if (value.toLowerCase() === 'false') return false;
        }
        return value;
      }

      // Match opening tag
      const tagMatch = str.match(/^<([^\s/>]+)([^>]*)>/);
      if (!tagMatch) return str;

      const tagName = tagMatch[1];
      const attrStr = tagMatch[2];
      const result = {};

      // Parse attributes
      if (!options.ignoreAttributes && attrStr) {
        const attrRegex = /([^\s=]+)=["']([^"']*)["']/g;
        let attrMatch;
        while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
          let value = attrMatch[2];
          if (options.parseNumbers && !isNaN(value) && value !== '') {
            value = parseFloat(value);
          }
          result[options.attributeNamePrefix + attrMatch[1]] = value;
        }
      }

      // Self-closing tag
      if (attrStr.endsWith('/') || str.match(new RegExp(`^<${tagName}[^>]*/>`))) {
        return { [tagName]: Object.keys(result).length ? result : '' };
      }

      // Find closing tag
      const closeTag = `</${tagName}>`;
      const closeIndex = str.lastIndexOf(closeTag);
      if (closeIndex === -1) {
        throw this.createStructuredError(
          'MALFORMED_XML',
          `Missing closing tag for ${tagName}`,
          `XML is malformed: Missing closing tag </${tagName}>. Check your XML structure.`,
          false,
          { tagName, position: tagMatch.index }
        );
      }

      const innerContent = str.slice(tagMatch[0].length, closeIndex);
      
      // Parse inner content
      if (!innerContent.trim().startsWith('<')) {
        // Text content
        let textValue = options.trimValues ? innerContent.trim() : innerContent;
        if (options.parseNumbers && !isNaN(textValue) && textValue !== '') {
          textValue = parseFloat(textValue);
        }
        if (options.parseBooleans) {
          if (textValue === 'true') textValue = true;
          if (textValue === 'false') textValue = false;
        }
        if (Object.keys(result).length > 0) {
          result[options.textNodeName] = textValue;
          return { [tagName]: result };
        }
        return { [tagName]: textValue };
      }

      // Parse child elements
      const children = this.parseChildren(innerContent, options);
      Object.assign(result, children);
      
      return { [tagName]: Object.keys(result).length ? result : '' };
    };

    return parseNode(xml);
  }

  parseChildren(content, options) {
    const result = {};
    const tagRegex = /<([^\s/>]+)([^>]*)>|<([^\s/>]+)([^>]*)\/>/g;
    let match;
    let lastIndex = 0;

    while ((match = tagRegex.exec(content)) !== null) {
      const tagName = match[1] || match[3];
      const isSelfClosing = match[3] !== undefined;
      
      if (isSelfClosing) {
        const value = {};
        if (!options.ignoreAttributes && match[4]) {
          const attrRegex = /([^\s=]+)=["']([^"']*)["']/g;
          let attrMatch;
          while ((attrMatch = attrRegex.exec(match[4])) !== null) {
            value[options.attributeNamePrefix + attrMatch[1]] = attrMatch[2];
          }
        }
        this.addToResult(result, tagName, Object.keys(value).length ? value : '', options);
        continue;
      }

      // Find matching close tag
      let depth = 1;
      let searchIndex = match.index + match[0].length;
      let closeIndex = -1;

      while (depth > 0 && searchIndex < content.length) {
        const openNext = content.indexOf(`<${tagName}`, searchIndex);
        const closeNext = content.indexOf(`</${tagName}>`, searchIndex);

        if (closeNext === -1) break;

        if (openNext !== -1 && openNext < closeNext) {
          depth++;
          searchIndex = openNext + 1;
        } else {
          depth--;
          if (depth === 0) {
            closeIndex = closeNext;
          }
          searchIndex = closeNext + 1;
        }
      }

      if (closeIndex !== -1) {
        const innerContent = content.slice(match.index + match[0].length, closeIndex);
        let value;

        if (!innerContent.trim().startsWith('<')) {
          value = options.trimValues ? innerContent.trim() : innerContent;
          if (options.parseNumbers && !isNaN(value) && value !== '') {
            value = parseFloat(value);
          }
        } else {
          value = this.parseChildren(innerContent, options);
        }

        // Handle attributes
        if (!options.ignoreAttributes && match[2]) {
          const attrs = {};
          const attrRegex = /([^\s=]+)=["']([^"']*)["']/g;
          let attrMatch;
          while ((attrMatch = attrRegex.exec(match[2])) !== null) {
            attrs[options.attributeNamePrefix + attrMatch[1]] = attrMatch[2];
          }
          if (Object.keys(attrs).length) {
            if (typeof value === 'object') {
              value = { ...attrs, ...value };
            } else {
              value = { ...attrs, [options.textNodeName]: value };
            }
          }
        }

        this.addToResult(result, tagName, value, options);
        tagRegex.lastIndex = closeIndex + `</${tagName}>`.length;
      }
    }

    return result;
  }

  addToResult(result, key, value, options) {
    if (result[key] !== undefined) {
      if (!Array.isArray(result[key])) {
        result[key] = [result[key]];
      }
      result[key].push(value);
    } else if (options.explicitArray) {
      result[key] = [value];
    } else {
      result[key] = value;
    }
  }

  async jsonToXml(inputData, context) {
    // Get JSON input
    let json = null;
    if (this.config.jsonInput) {
      try { json = JSON.parse(this.config.jsonInput); } catch (e) { json = this.config.jsonInput; }
    }
    if (this.config.inputField && inputData[this.config.inputField]) {
      json = inputData[this.config.inputField];
    } else if (!json && inputData.json) {
      json = inputData.json;
    } else if (!json && typeof inputData === 'object') {
      json = inputData;
    }

    if (!json) {
      throw this.createStructuredError(
        'MISSING_INPUT',
        'No JSON input provided',
        'JSON input is required. Provide JSON data via the jsonInput field or connect a previous node.',
        false,
        { inputField: this.config.inputField }
      );
    }

    const options = {
      rootName: this.config.rootName || 'root',
      includeDeclaration: this.config.includeDeclaration !== false,
      xmlVersion: this.config.xmlVersion || '1.0',
      encoding: this.config.encoding || 'UTF-8',
      prettyPrint: this.config.prettyPrint !== false,
      indentSize: this.config.indentSize || 2,
      cdataFields: this.config.cdataFields ? this.config.cdataFields.split(',').map(f => f.trim()) : [],
    };

    return this.buildXml(json, options);
  }

  buildXml(json, options, depth = 0) {
    const indent = options.prettyPrint ? ' '.repeat(depth * options.indentSize) : '';
    const newline = options.prettyPrint ? '\n' : '';
    let xml = '';

    if (depth === 0 && options.includeDeclaration) {
      xml += `<?xml version="${options.xmlVersion}" encoding="${options.encoding}"?>${newline}`;
    }

    const buildElement = (key, value, d) => {
      const ind = options.prettyPrint ? ' '.repeat(d * options.indentSize) : '';
      
      if (value === null || value === undefined) {
        return `${ind}<${key}/>${newline}`;
      }

      if (Array.isArray(value)) {
        return value.map(item => buildElement(key, item, d)).join('');
      }

      if (typeof value === 'object') {
        let attrs = '';
        let children = '';
        let hasChildren = false;

        for (const [k, v] of Object.entries(value)) {
          if (k.startsWith('@_')) {
            attrs += ` ${k.slice(2)}="${this.escapeXml(String(v))}"`;
          } else if (k === '#text') {
            children += this.escapeXml(String(v));
          } else {
            hasChildren = true;
            children += buildElement(k, v, d + 1);
          }
        }

        if (!hasChildren && !children) {
          return `${ind}<${key}${attrs}/>${newline}`;
        }

        if (hasChildren) {
          return `${ind}<${key}${attrs}>${newline}${children}${ind}</${key}>${newline}`;
        }
        return `${ind}<${key}${attrs}>${children}</${key}>${newline}`;
      }

      const strValue = String(value);
      if (options.cdataFields.includes(key)) {
        return `${ind}<${key}><![CDATA[${strValue}]]></${key}>${newline}`;
      }
      return `${ind}<${key}>${this.escapeXml(strValue)}</${key}>${newline}`;
    };

    // Handle root
    if (typeof json === 'object' && !Array.isArray(json)) {
      const keys = Object.keys(json);
      if (keys.length === 1 && !keys[0].startsWith('@_')) {
        // Single root element
        xml += buildElement(keys[0], json[keys[0]], depth);
      } else {
        // Wrap in root
        xml += `${indent}<${options.rootName}>${newline}`;
        for (const [key, value] of Object.entries(json)) {
          xml += buildElement(key, value, depth + 1);
        }
        xml += `${indent}</${options.rootName}>${newline}`;
      }
    } else {
      xml += `${indent}<${options.rootName}>${this.escapeXml(String(json))}</${options.rootName}>${newline}`;
    }

    return xml.trim();
  }

  escapeXml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'XML Parser',
      description: 'Parse XML to JSON or convert JSON to XML',
      icon: '📄',
      color: '#E34F26',
      category: 'transform',
    };
  }
}

module.exports = XmlParserNode;
