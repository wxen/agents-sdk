// SPDX-License-Identifier: MIT
#pragma once
#include <cstddef>
#include <set>
#include <string>
#include <string_view>

// Shared by ranking and the host's bounded index. Input is ASCII-folded.
// Punctuation between identifiers and CJK text need not be present.
namespace vey::record_keys {
using Keys = std::set<std::string>;

inline bool letter(char c) { return c >= 'a' && c <= 'z'; }
inline bool digit(char c) { return c >= '0' && c <= '9'; }
inline bool part(char c) { return letter(c) || digit(c); }
inline bool joins(char c) { return c == '-' || c == '_'; }

inline bool identifier(std::string_view token) {
    if (token.size() < 4 || token.size() > 80 || !letter(token.front())) return false;
    std::size_t digits = 0;
    for (std::size_t i = 0; i < token.size(); ++i) {
        const auto c = token[i];
        if (!part(c) && (!joins(c) || i + 1 == token.size() || !part(token[i + 1]))) return false;
        digits += digit(c);
    }
    return digits != 0;
}

inline Keys extract(std::string_view text) {
    Keys result;
    for (std::size_t i = 0; i < text.size() && result.size() < 12;) {
        if (!part(text[i])) {
            ++i;
            continue;
        }
        const auto start = i++;
        while (i < text.size()) {
            if (part(text[i])) ++i;
            else if (joins(text[i]) && i + 1 < text.size() && part(text[i + 1])) i += 2;
            else break;
        }
        const auto token = text.substr(start, i - start);
        if (identifier(token)) result.emplace(token);
    }
    return result;
}

// A truncated prefix cannot certify a right boundary by itself.
inline std::size_t find(std::string_view text, std::string_view key, bool more = false) {
    if (key.empty()) return text.npos;
    for (auto p = text.find(key); p != text.npos; p = text.find(key, p + 1)) {
        if (p && (part(text[p - 1]) || (joins(text[p - 1]) && p >= 2 && part(text[p - 2]))))
            continue;
        const auto end = p + key.size();
        if (end == text.size()) return more ? text.npos : p;
        if (part(text[end]) ||
            (joins(text[end]) && (end + 1 < text.size() ? part(text[end + 1]) : more)))
            continue;
        return p;
    }
    return text.npos;
}

inline std::size_t locate(std::string_view text, const Keys &keys, bool more = false) {
    auto position = text.npos;
    for (const auto &key : keys) {
        const auto hit = find(text, key, more);
        if (hit < position) position = hit;
    }
    return position;
}
} // namespace vey::record_keys
