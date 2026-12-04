export function clePrivee(scope) {
    return ["private", scope];
}

export function effacerCachePrive(queryClient, scope) {
    const cle = clePrivee(scope);
    void queryClient.cancelQueries({ queryKey: cle });
    queryClient.removeQueries({ queryKey: cle });

    const mutations = queryClient.getMutationCache();
    for (const mutation of mutations.findAll({ mutationKey: cle })) {
        mutations.remove(mutation);
    }
}
