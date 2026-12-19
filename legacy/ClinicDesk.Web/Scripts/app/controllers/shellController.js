// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
// Known problem #8: $rootScope events used as a message bus between screens.
angular.module('clinicDesk').controller('ShellController', ['$scope', '$rootScope', '$location', 'clientService',
    function ($scope, $rootScope, $location, clientService) {
        $scope.clientCount = '…';
        $scope.isActive = function (path) { return $location.path().indexOf(path) === 0; };

        function refreshCount() {
            clientService.list().then(function (res) { $scope.clientCount = res.data.length; });
        }
        $rootScope.$on('clients:changed', refreshCount);
        refreshCount();
    }]);
