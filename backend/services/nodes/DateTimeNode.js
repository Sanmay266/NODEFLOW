/**
 * DateTime Node - Enhanced
 * n8n-style date/time manipulation with timezone support
 * 
 * Operations:
 * - format: Format date to string
 * - add: Add time to date
 * - subtract: Subtract time from date
 * - diff: Calculate difference between dates
 * - round: Round date to nearest unit
 * - extract: Extract parts (year, month, day, etc.)
 * - convert: Convert between timezones
 */

const BaseNode = require('../BaseNode');

class DateTimeNode extends BaseNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
    }

    async executeWithResolvedConfig(config, inputs, context) {
        const operation = config.operation || 'format';

        // Get date from config or inputs
        let dateStr = config.date;
        if (!dateStr || dateStr === '') {
            dateStr = inputs.signup_date || inputs.date || inputs.timestamp || inputs.datetime || inputs.created_at || 'now';
        }

        // Parse date with timezone awareness
        let date = this.parseDate(dateStr, config.inputTimezone);
        
        const amount = Number(config.amount || 1);
        const unit = config.unit || 'days';

        switch (operation) {
            case 'format':
                return this.formatOperation(date, config, inputs);
            case 'add':
                return this.addSubtractOperation(date, amount, unit, 1, config, inputs);
            case 'subtract':
                return this.addSubtractOperation(date, amount, unit, -1, config, inputs);
            case 'diff':
                return this.diffOperation(date, config, inputs);
            case 'round':
                return this.roundOperation(date, config, inputs);
            case 'extract':
                return this.extractOperation(date, config, inputs);
            case 'convert':
                return this.convertTimezoneOperation(date, config, inputs);
            default:
                throw new Error(`Unknown operation: ${operation}`);
        }
    }

    parseDate(dateStr, timezone) {
        if (!dateStr || String(dateStr).toLowerCase() === 'now') {
            return new Date();
        }
        
        // Handle Unix timestamps
        if (typeof dateStr === 'number') {
            // If less than year 3000 in seconds, assume seconds
            if (dateStr < 32503680000) {
                return new Date(dateStr * 1000);
            }
            return new Date(dateStr);
        }

        const date = new Date(dateStr);
        if (isNaN(date.getTime())) {
            throw new Error(`Invalid date: ${dateStr}`);
        }
        return date;
    }

    formatOperation(date, config, inputs) {
        const format = config.format || 'YYYY-MM-DD';
        const outputTimezone = config.outputTimezone;
        
        // Apply timezone offset if specified
        let targetDate = date;
        if (outputTimezone) {
            targetDate = this.applyTimezone(date, outputTimezone);
        }

        return {
            original: date.toISOString(),
            formatted: this.formatDate(targetDate, format),
            formattedDate: this.formatDate(targetDate, format),
            iso: targetDate.toISOString(),
            timestamp: Math.floor(targetDate.getTime() / 1000),
            timestampMs: targetDate.getTime(),
            ...inputs,
        };
    }

    addSubtractOperation(date, amount, unit, factor, config, inputs) {
        const newDate = this.addTime(date, amount * factor, unit);
        const format = config.format || 'YYYY-MM-DD HH:mm:ss';
        
        return {
            original: date.toISOString(),
            operation: factor > 0 ? 'add' : 'subtract',
            amount,
            unit,
            result: newDate.toISOString(),
            formatted: this.formatDate(newDate, format),
            timestamp: Math.floor(newDate.getTime() / 1000),
            ...inputs,
        };
    }

    diffOperation(date, config, inputs) {
        const date2Str = config.date2;
        if (!date2Str) throw new Error('Second date required for diff operation');
        
        const date2 = this.parseDate(date2Str);
        const diffMs = Math.abs(date.getTime() - date2.getTime());
        
        const diffSeconds = diffMs / 1000;
        const diffMinutes = diffSeconds / 60;
        const diffHours = diffMinutes / 60;
        const diffDays = diffHours / 24;
        const diffWeeks = diffDays / 7;
        const diffMonths = diffDays / 30.44; // Average month
        const diffYears = diffDays / 365.25;

        // Return in requested unit if specified
        const returnUnit = config.returnUnit || 'all';
        
        const diff = {
            milliseconds: Math.round(diffMs),
            seconds: Math.round(diffSeconds),
            minutes: Math.round(diffMinutes),
            hours: Math.round(diffHours),
            days: Math.round(diffDays),
            weeks: Math.round(diffWeeks),
            months: Math.round(diffMonths),
            years: Math.round(diffYears),
        };

        return {
            date1: date.toISOString(),
            date2: date2.toISOString(),
            diff,
            inUnit: returnUnit !== 'all' ? diff[returnUnit] : diff.days,
            isBefore: date < date2,
            isAfter: date > date2,
            isSame: date.getTime() === date2.getTime(),
            ...inputs,
        };
    }

    roundOperation(date, config, inputs) {
        const roundTo = config.roundTo || 'day';
        const roundMode = config.roundMode || 'nearest'; // nearest, floor, ceil
        
        let rounded = new Date(date);
        
        switch (roundTo) {
            case 'minute':
                if (roundMode === 'floor') rounded.setSeconds(0, 0);
                else if (roundMode === 'ceil') {
                    if (rounded.getSeconds() > 0 || rounded.getMilliseconds() > 0) {
                        rounded.setMinutes(rounded.getMinutes() + 1);
                    }
                    rounded.setSeconds(0, 0);
                } else {
                    if (rounded.getSeconds() >= 30) rounded.setMinutes(rounded.getMinutes() + 1);
                    rounded.setSeconds(0, 0);
                }
                break;
            case 'hour':
                if (roundMode === 'floor') rounded.setMinutes(0, 0, 0);
                else if (roundMode === 'ceil') {
                    if (rounded.getMinutes() > 0 || rounded.getSeconds() > 0) {
                        rounded.setHours(rounded.getHours() + 1);
                    }
                    rounded.setMinutes(0, 0, 0);
                } else {
                    if (rounded.getMinutes() >= 30) rounded.setHours(rounded.getHours() + 1);
                    rounded.setMinutes(0, 0, 0);
                }
                break;
            case 'day':
                if (roundMode === 'floor') rounded.setHours(0, 0, 0, 0);
                else if (roundMode === 'ceil') {
                    if (rounded.getHours() > 0 || rounded.getMinutes() > 0) {
                        rounded.setDate(rounded.getDate() + 1);
                    }
                    rounded.setHours(0, 0, 0, 0);
                } else {
                    if (rounded.getHours() >= 12) rounded.setDate(rounded.getDate() + 1);
                    rounded.setHours(0, 0, 0, 0);
                }
                break;
            case 'week':
                const dayOfWeek = rounded.getDay();
                const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday = 0
                rounded.setDate(rounded.getDate() - diff);
                rounded.setHours(0, 0, 0, 0);
                break;
            case 'month':
                if (roundMode === 'floor') rounded.setDate(1);
                else if (roundMode === 'ceil') {
                    if (rounded.getDate() > 1) {
                        rounded.setMonth(rounded.getMonth() + 1);
                    }
                    rounded.setDate(1);
                } else {
                    if (rounded.getDate() > 15) rounded.setMonth(rounded.getMonth() + 1);
                    rounded.setDate(1);
                }
                rounded.setHours(0, 0, 0, 0);
                break;
            case 'year':
                if (roundMode === 'floor') {
                    rounded.setMonth(0, 1);
                } else if (roundMode === 'ceil') {
                    if (rounded.getMonth() > 0 || rounded.getDate() > 1) {
                        rounded.setFullYear(rounded.getFullYear() + 1);
                    }
                    rounded.setMonth(0, 1);
                } else {
                    if (rounded.getMonth() >= 6) rounded.setFullYear(rounded.getFullYear() + 1);
                    rounded.setMonth(0, 1);
                }
                rounded.setHours(0, 0, 0, 0);
                break;
        }

        return {
            original: date.toISOString(),
            rounded: rounded.toISOString(),
            roundedTo: roundTo,
            mode: roundMode,
            formatted: this.formatDate(rounded, config.format || 'YYYY-MM-DD'),
            ...inputs,
        };
    }

    extractOperation(date, config, inputs) {
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                           'July', 'August', 'September', 'October', 'November', 'December'];
        
        return {
            original: date.toISOString(),
            year: date.getFullYear(),
            month: date.getMonth() + 1,
            monthName: monthNames[date.getMonth()],
            monthNameShort: monthNames[date.getMonth()].substring(0, 3),
            day: date.getDate(),
            dayOfWeek: date.getDay(),
            dayName: dayNames[date.getDay()],
            dayNameShort: dayNames[date.getDay()].substring(0, 3),
            hour: date.getHours(),
            minute: date.getMinutes(),
            second: date.getSeconds(),
            millisecond: date.getMilliseconds(),
            quarter: Math.ceil((date.getMonth() + 1) / 3),
            weekOfYear: this.getWeekOfYear(date),
            dayOfYear: this.getDayOfYear(date),
            isLeapYear: this.isLeapYear(date.getFullYear()),
            isWeekend: date.getDay() === 0 || date.getDay() === 6,
            timestamp: Math.floor(date.getTime() / 1000),
            ...inputs,
        };
    }

    convertTimezoneOperation(date, config, inputs) {
        const fromTimezone = config.fromTimezone || 'UTC';
        const toTimezone = config.toTimezone || 'UTC';
        
        // Simple timezone offset conversion
        const converted = this.applyTimezone(date, toTimezone);
        
        return {
            original: date.toISOString(),
            converted: converted.toISOString(),
            fromTimezone,
            toTimezone,
            formatted: this.formatDate(converted, config.format || 'YYYY-MM-DD HH:mm:ss'),
            ...inputs,
        };
    }

    applyTimezone(date, timezone) {
        // Common timezone offsets
        const offsets = {
            'UTC': 0, 'GMT': 0,
            'EST': -5, 'EDT': -4, 'CST': -6, 'CDT': -5,
            'MST': -7, 'MDT': -6, 'PST': -8, 'PDT': -7,
            'CET': 1, 'CEST': 2, 'EET': 2, 'EEST': 3,
            'IST': 5.5, 'JST': 9, 'AEST': 10, 'AEDT': 11,
        };
        
        const offset = offsets[timezone.toUpperCase()] || 0;
        const utc = date.getTime() + (date.getTimezoneOffset() * 60000);
        return new Date(utc + (offset * 3600000));
    }

    addTime(date, amount, unit) {
        const newDate = new Date(date);
        switch (unit) {
            case 'milliseconds': newDate.setMilliseconds(newDate.getMilliseconds() + amount); break;
            case 'seconds': newDate.setSeconds(newDate.getSeconds() + amount); break;
            case 'minutes': newDate.setMinutes(newDate.getMinutes() + amount); break;
            case 'hours': newDate.setHours(newDate.getHours() + amount); break;
            case 'days': newDate.setDate(newDate.getDate() + amount); break;
            case 'weeks': newDate.setDate(newDate.getDate() + (amount * 7)); break;
            case 'months': newDate.setMonth(newDate.getMonth() + amount); break;
            case 'years': newDate.setFullYear(newDate.getFullYear() + amount); break;
        }
        return newDate;
    }

    formatDate(date, format) {
        const map = {
            'YYYY': date.getFullYear(),
            'YY': String(date.getFullYear()).slice(-2),
            'MM': String(date.getMonth() + 1).padStart(2, '0'),
            'M': date.getMonth() + 1,
            'DD': String(date.getDate()).padStart(2, '0'),
            'D': date.getDate(),
            'HH': String(date.getHours()).padStart(2, '0'),
            'H': date.getHours(),
            'hh': String(date.getHours() % 12 || 12).padStart(2, '0'),
            'h': date.getHours() % 12 || 12,
            'mm': String(date.getMinutes()).padStart(2, '0'),
            'm': date.getMinutes(),
            'ss': String(date.getSeconds()).padStart(2, '0'),
            's': date.getSeconds(),
            'SSS': String(date.getMilliseconds()).padStart(3, '0'),
            'A': date.getHours() >= 12 ? 'PM' : 'AM',
            'a': date.getHours() >= 12 ? 'pm' : 'am',
            'dddd': ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getDay()],
            'ddd': ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()],
            'MMMM': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][date.getMonth()],
            'MMM': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()],
            'X': Math.floor(date.getTime() / 1000),
            'x': date.getTime(),
        };

        return format.replace(/YYYY|YY|MMMM|MMM|MM|M|dddd|ddd|DD|D|HH|H|hh|h|mm|m|ss|s|SSS|A|a|X|x/g, matched => map[matched]);
    }

    getWeekOfYear(date) {
        const start = new Date(date.getFullYear(), 0, 1);
        const diff = date - start + ((start.getTimezoneOffset() - date.getTimezoneOffset()) * 60000);
        return Math.ceil((diff / 86400000 + start.getDay() + 1) / 7);
    }

    getDayOfYear(date) {
        const start = new Date(date.getFullYear(), 0, 0);
        const diff = date - start;
        return Math.floor(diff / 86400000);
    }

    isLeapYear(year) {
        return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    }

    getNodeMetadata() {
        return {
            id: this.id,
            type: 'date-time',
            category: 'processors',
            name: 'Date & Time',
            description: 'Format, manipulate, and compare dates with timezone support',
            icon: 'clock',
            color: '#10B981',
            inputs: [{ id: 'input', name: 'Input', type: 'any' }],
            outputs: [{ id: 'output', name: 'Result', type: 'json' }],
            configSchema: {
                operation: {
                    type: 'select',
                    label: 'Operation',
                    options: [
                        { value: 'format', label: 'Format Date' },
                        { value: 'add', label: 'Add to Date' },
                        { value: 'subtract', label: 'Subtract from Date' },
                        { value: 'diff', label: 'Get Time Between Dates' },
                        { value: 'round', label: 'Round Date' },
                        { value: 'extract', label: 'Extract Date Parts' },
                        { value: 'convert', label: 'Convert Timezone' },
                    ],
                    default: 'format',
                },
                date: { type: 'string', label: 'Date', placeholder: 'now or ISO date string' },
                date2: { type: 'string', label: 'Second Date', showIf: { operation: 'diff' } },
                format: { type: 'string', label: 'Output Format', default: 'YYYY-MM-DD', 
                         description: 'YYYY, MM, DD, HH, mm, ss, dddd, MMMM, etc.' },
                amount: { type: 'number', label: 'Amount', default: 1, showIf: { operation: ['add', 'subtract'] } },
                unit: {
                    type: 'select', label: 'Unit',
                    options: ['milliseconds', 'seconds', 'minutes', 'hours', 'days', 'weeks', 'months', 'years'],
                    default: 'days', showIf: { operation: ['add', 'subtract'] },
                },
                roundTo: {
                    type: 'select', label: 'Round To',
                    options: ['minute', 'hour', 'day', 'week', 'month', 'year'],
                    default: 'day', showIf: { operation: 'round' },
                },
                roundMode: {
                    type: 'select', label: 'Round Mode',
                    options: [{ value: 'nearest', label: 'Nearest' }, { value: 'floor', label: 'Down' }, { value: 'ceil', label: 'Up' }],
                    default: 'nearest', showIf: { operation: 'round' },
                },
                inputTimezone: { type: 'string', label: 'Input Timezone', placeholder: 'UTC, EST, PST, etc.' },
                outputTimezone: { type: 'string', label: 'Output Timezone', placeholder: 'UTC, EST, PST, etc.', showIf: { operation: ['format', 'convert'] } },
                fromTimezone: { type: 'string', label: 'From Timezone', default: 'UTC', showIf: { operation: 'convert' } },
                toTimezone: { type: 'string', label: 'To Timezone', default: 'UTC', showIf: { operation: 'convert' } },
                returnUnit: {
                    type: 'select', label: 'Return Difference In',
                    options: ['all', 'milliseconds', 'seconds', 'minutes', 'hours', 'days', 'weeks', 'months', 'years'],
                    default: 'all', showIf: { operation: 'diff' },
                },
            },
        };
    }

    validateConfig(config) {
        const validOperations = ['format', 'add', 'subtract', 'diff', 'round', 'extract', 'convert'];
        if (config.operation && !validOperations.includes(config.operation)) {
            throw new Error(`Invalid operation: ${config.operation}`);
        }

        const validUnits = ['milliseconds', 'seconds', 'minutes', 'hours', 'days', 'weeks', 'months', 'years'];
        if (config.unit && !validUnits.includes(config.unit)) {
            throw new Error(`Invalid unit: ${config.unit}`);
        }

        if ((config.operation === 'add' || config.operation === 'subtract') && 
            config.amount !== undefined && (typeof config.amount !== 'number' || isNaN(config.amount))) {
            throw new Error('Amount must be a valid number');
        }

        return true;
    }
}

module.exports = DateTimeNode;
