"""Write station JSON in the house style used in stations/json/:
2-space indent, short scalar arrays inline, and each image
entry on a single line."""
import json

def _inline(v):
    return json.dumps(v, ensure_ascii=False)

def _inline_obj(d):
    # One-line object with padding inside the braces: { "file": ... }
    return '{ ' + _inline(d)[1:-1] + ' }'

def _fmt(v, level):
    pad = '  ' * level
    inner = '  ' * (level + 1)
    if isinstance(v, dict):
        if not v:
            return '{}'
        items = [inner + _inline(k) + ': ' + _fmt(val, level + 1) for k, val in v.items()]
        return '{\n' + ',\n'.join(items) + '\n' + pad + '}'
    if isinstance(v, list):
        if not v:
            return '[]'
        if all(not isinstance(x, (dict, list)) for x in v):
            return _inline(v)
        items = [inner + (_inline_obj(x) if isinstance(x, dict) else _fmt(x, level + 1)) for x in v]
        return '[\n' + ',\n'.join(items) + '\n' + pad + ']'
    return _inline(v)

def dumps(data):
    return _fmt(data, 0) + '\n'
