<?php

namespace App\Ai\Codex;

use stdClass;

class CodexSchema
{
    public static function object(array $properties): array
    {
        return [
            'type' => 'object',
            'properties' => $properties,
            'required' => array_keys($properties),
            'additionalProperties' => false,
        ];
    }

    /**
     * Verify the strict schema subset used by the Codex adapters.
     */
    public static function accepts(mixed $value, array $schema): bool
    {
        $type = match (true) {
            $value instanceof stdClass => 'object',
            is_array($value) => 'array',
            is_string($value) => 'string',
            is_int($value) => 'integer',
            $value === null => 'null',
            default => '',
        };

        if (! in_array($type, (array) $schema['type'], true)
            || (isset($schema['enum']) && ! in_array($value, $schema['enum'], true))) {
            return false;
        }

        if ($type === 'object') {
            $fields = get_object_vars($value);
            if (count($fields) !== count($schema['properties'])) {
                return false;
            }

            foreach ($schema['properties'] as $name => $property) {
                if (! array_key_exists($name, $fields) || ! self::accepts($fields[$name], $property)) {
                    return false;
                }
            }
        }

        if ($type === 'array') {
            if (count($value) < ($schema['minItems'] ?? 0) || count($value) > ($schema['maxItems'] ?? PHP_INT_MAX)) {
                return false;
            }

            foreach ($value as $item) {
                if (! self::accepts($item, $schema['items'])) {
                    return false;
                }
            }
        }

        return true;
    }
}
