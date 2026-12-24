#include "vey/agents.h"
#include <iostream>
#include <string>

int main() {
    std::string line;
    while (std::getline(std::cin, line)) {
        char *reply = vey_agents(line.c_str());
        if (!reply) return 1;
        std::cout << reply << std::endl;
        vey_agents_free(reply);
    }
}
